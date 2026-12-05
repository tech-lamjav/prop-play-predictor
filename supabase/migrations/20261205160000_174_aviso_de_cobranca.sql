-- ============================================================================
-- 174 — os avisos de cobrança do teste com cartão (#578, #579)
-- ============================================================================
-- Dois avisos no Telegram, decididos em 05/12/2026:
--
--   · `amanha` — 24h antes da primeira cobrança do teste: valor, dia e como
--     cancelar;
--   · `falhou` — a cobrança não passou: link para trocar o cartão.
--
-- Uma tabela só, com a CHAVE do aviso como chave primária:
--
--   · `amanha:<assinatura>` — um aviso por teste;
--   · `falhou:<fatura>` — um aviso por fatura recusada. O Stripe retenta a
--     mesma fatura e manda o evento a cada tentativa; a pessoa recebe um.
--
-- A tabela é ao mesmo tempo a RESERVA (inserir antes de mandar, como a 150) e
-- a FILA do `falhou`: o webhook só enfileira, e quem manda é a função
-- `notify-cobranca`, dentro da janela de silêncio. Cobrança recusada às 3h da
-- manhã não vira DM às 3h da manhã.
--
-- Avisos de SERVIÇO: não respeitam `futebol_ofertas_muted` nem
-- `settlement_reminders_muted`. Quem vai ser cobrado precisa saber.
--
-- SEM CRON, como a 150: migration aplica sozinha no merge, e mensagem que
-- começa a sair por efeito colateral de merge é o acidente que não pode
-- acontecer. O agendamento está no fim, comentado.
-- ============================================================================

create table if not exists public.aviso_de_cobranca (
  chave       text primary key,
  user_id     uuid not null references public.users(id) on delete cascade,
  tipo        text not null check (tipo in ('amanha', 'falhou')),
  -- O que o texto precisa e o banco não tem: valor, moeda, dia. Gravado por
  -- quem enfileira, para a mensagem dizer o que era verdade naquele instante.
  contexto    jsonb not null default '{}'::jsonb,
  criada_em   timestamptz not null default now(),
  enviada_em  timestamptz,
  erro        text
);

comment on table public.aviso_de_cobranca is
  'Avisos de cobranca do teste com cartao: fila e reserva. Chave amanha:<assinatura> ou falhou:<fatura>; uma DM por chave, para sempre.';

create index if not exists idx_aviso_de_cobranca_pendente
  on public.aviso_de_cobranca (criada_em)
  where enviada_em is null and erro is null;

alter table public.aviso_de_cobranca enable row level security;
-- Sem policy: só o service_role alcança (padrão da 079 e da 150).

-- ── Quem recebe o aviso de 24h antes ────────────────────────────────────────
-- Lê o que o webhook gravou (172). A palavra final é do Stripe, no instante do
-- envio — a pessoa pode ter cancelado há um minuto —, mas a lista sai daqui.
--
-- `stripe_trial_ends_at` já é nula para quem cancelou no meio do teste, então
-- essa pessoa nem entra na lista.
create or replace function public.get_aviso_cobranca_amanha_targets(
  p_horas integer default 24
)
returns table(user_id uuid, chat_id text, user_name text, subscription_id text, cobranca_em timestamptz)
language sql
stable
security definer
set search_path to ''
as $function$
  select u.id, u.telegram_chat_id::text, u.name::text, u.stripe_subscription_id::text, u.stripe_trial_ends_at
    from public.users u
   where u.telegram_chat_id is not null
     and u.stripe_subscription_status = 'trialing'
     and u.stripe_subscription_id is not null
     and u.stripe_trial_ends_at > now()
     and u.stripe_trial_ends_at <= now() + make_interval(hours => p_horas)
     and not exists (
       select 1 from public.aviso_de_cobranca a
        where a.chave = 'amanha:' || u.stripe_subscription_id
     )
   order by u.stripe_trial_ends_at;
$function$;

comment on function public.get_aviso_cobranca_amanha_targets(integer) is
  'Quem esta no teste com cartao, com Telegram, com a primeira cobranca nas proximas p_horas e sem aviso ainda.';

revoke execute on function public.get_aviso_cobranca_amanha_targets(integer) from public;
revoke execute on function public.get_aviso_cobranca_amanha_targets(integer) from anon, authenticated;
grant execute on function public.get_aviso_cobranca_amanha_targets(integer) to service_role;

-- ── O agendamento, quando for decidido ──────────────────────────────────────
-- Propositalmente COMENTADO. Rode à mão, no editor de SQL, depois de o texto
-- ser aprovado e de um `mode=report` ter mostrado quem receberia.
--
-- Segredos no Vault: notify_cobranca_url e notify_cobranca_cron_secret.
--
-- De hora em hora, no minuto 15: o aviso de 24h sai assim que a pessoa entra
-- na janela, e o de falha sai na primeira hora dentro do silêncio.
--
-- do $$
-- begin
--   if exists (select 1 from cron.job where jobname = 'notify-cobranca') then
--     perform cron.unschedule('notify-cobranca');
--   end if;
-- end $$;
--
-- select cron.schedule('notify-cobranca', '15 * * * *', $job$
--   select net.http_post(
--     url := (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cobranca_url') || '?mode=send',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cobranca_cron_secret')
--     ),
--     body := '{}'::jsonb,
--     timeout_milliseconds := 60000
--   );
-- $job$);
