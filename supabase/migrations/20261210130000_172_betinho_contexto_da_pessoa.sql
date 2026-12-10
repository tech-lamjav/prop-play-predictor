-- ============================================================================
-- 172 — o Betinho sabe em que idioma e em que relógio falar com a pessoa
-- ============================================================================
-- Spec na issue #620, ticket #621.
--
-- O site fala espanhol desde o #532, mas guarda a escolha de idioma SÓ no
-- navegador. O servidor não tinha onde ler, e o Betinho — que roda no servidor
-- — falava português com todo mundo. O relógio era o mesmo problema: tudo sai
-- pelo horário de Brasília, e o resumo das 10h chega às 8h em Bogotá.
--
-- Esta migration dá ao servidor os dois sinais que faltavam e uma leitura
-- única dos três (idioma, fuso, país), que é o que `contexto-da-pessoa.ts`
-- consome:
--
--   · `users.idioma` — o que a pessoa ESCOLHEU. Vazio é "não escolheu", e não
--     português: quem decide o recuo é o contexto da pessoa, pelo país;
--   · `users.fuso` — o fuso IANA do navegador, gravado pelo site;
--   · `telegram_link_tokens.idioma/fuso` — a tela de onde a pessoa clicou em
--     "Conectar meu Telegram". O vínculo grava os dois na conta só se ela
--     ainda não tiver;
--   · `sinais_do_contexto` — idioma, fuso e país de várias pessoas numa ida,
--     para os envios em lote. O país mora no metadado da conta, em
--     `auth.users`, e por isso a leitura é `security definer`.
--
-- Nada muda para quem já usa: colunas vazias resolvem para português e
-- Brasília, que é o que todo mundo recebia.
-- ============================================================================

alter table public.users
  add column if not exists idioma text,
  add column if not exists fuso text;

-- O conjunto de idiomas é fechado e espelha `IDIOMAS` do site e do bot.
-- Idioma novo é uma linha lá e uma troca desta restrição.
alter table public.users
  drop constraint if exists users_idioma_conhecido;
alter table public.users
  add constraint users_idioma_conhecido check (idioma is null or idioma in ('pt', 'es'));

comment on column public.users.idioma is
  'O idioma que a pessoa escolheu (site ou /idioma no bot). Vazio = não escolheu; o recuo é pelo país do cadastro. Ver supabase/functions/shared/contexto-da-pessoa.ts.';
comment on column public.users.fuso is
  'Fuso IANA do navegador da pessoa (America/Bogota), gravado pelo site. Vazio = recuo pelo país do cadastro, depois Brasília.';

alter table public.telegram_link_tokens
  add column if not exists idioma text,
  add column if not exists fuso text;

-- ── O token de vínculo leva a tela junto ────────────────────────────────────
-- ⚠️ DROP antes do CREATE, e não `create or replace`: a assinatura muda, e o
-- replace criaria uma SEGUNDA função ao lado da antiga. Com as duas, a chamada
-- sem argumento do front antigo fica ambígua e falha.
drop function if exists public.get_telegram_link_token();

create or replace function public.get_telegram_link_token(
  p_idioma text default null,
  p_fuso text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token uuid;
  v_idioma text := case when p_idioma in ('pt', 'es') then p_idioma end;
  v_fuso text := case
    when p_fuso is not null and exists (select 1 from pg_timezone_names where name = p_fuso)
      then p_fuso
  end;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  update telegram_link_tokens
     set expires_at = now()
   where user_id = auth.uid()
     and used_at is null
     and expires_at > now();

  insert into telegram_link_tokens (user_id, idioma, fuso)
  values (auth.uid(), v_idioma, v_fuso)
  returning token into v_token;

  return v_token;
end;
$$;

revoke execute on function public.get_telegram_link_token(text, text) from public, anon, authenticated;
grant execute on function public.get_telegram_link_token(text, text) to authenticated;

-- ── O site grava o fuso do navegador ────────────────────────────────────────
-- Função, e não UPDATE direto do navegador, para o valor ser conferido contra
-- a lista de fusos do próprio banco: um fuso inválido gravado na conta faria
-- cada envio cair no recuo em silêncio, e ninguém saberia por quê.
--
-- Sobrescreve de propósito. O navegador de AGORA é o melhor sinal de onde a
-- pessoa está; quem se mudou de Manaus para São Paulo não pode ficar preso ao
-- relógio antigo.
create or replace function public.gravar_fuso_da_conta(p_fuso text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_fuso is null or not exists (select 1 from pg_timezone_names where name = p_fuso) then
    return;
  end if;

  update users
     set fuso = p_fuso
   where id = auth.uid()
     and fuso is distinct from p_fuso;
end;
$$;

revoke execute on function public.gravar_fuso_da_conta(text) from public, anon, authenticated;
grant execute on function public.gravar_fuso_da_conta(text) to authenticated;

-- ── A leitura dos três sinais, em lote ──────────────────────────────────────
-- Só para o servidor (service_role): devolve o país do cadastro de qualquer
-- conta, e isso não é coisa que um navegador possa perguntar sobre outra
-- pessoa.
create or replace function public.sinais_do_contexto(p_ids uuid[])
returns table(user_id uuid, idioma text, fuso text, pais text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id,
         u.idioma,
         u.fuso,
         nullif(trim(a.raw_user_meta_data->>'country'), '')
    from public.users u
    left join auth.users a on a.id = u.id
   where u.id = any(p_ids);
$$;

revoke execute on function public.sinais_do_contexto(uuid[]) from public, anon, authenticated;
grant execute on function public.sinais_do_contexto(uuid[]) to service_role;
