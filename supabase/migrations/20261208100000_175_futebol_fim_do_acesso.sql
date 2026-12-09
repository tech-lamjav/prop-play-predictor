-- ============================================================================
-- 175 — o futebol sabe quando a assinatura acaba (#589, #590)
-- ============================================================================
-- Até aqui o futebol era o único plano sem as três colunas de metadados que o
-- Betinho e a NBA têm desde a 027: fim do período, data do cancelamento e se o
-- cancelamento é no fim do período. O webhook pulava o futebol de propósito,
-- porque gravar uma coluna que não existe derruba o UPDATE inteiro
-- (`shared/concessoes.ts`). Esta migration cria as colunas, e o webhook passa
-- a gravá-las.
--
-- Duas telas dependem disso:
--
--   · #589 — quem cancela durante o teste com cartão perdia o chip e não via
--     até quando tem acesso. `get_futebol_access` passa a devolver
--     `acesso_ate` para o assinante com cancelamento marcado;
--   · #590 — Configurações → Assinatura passa a mostrar o Futebol, com a
--     próxima cobrança ou a data do cancelamento.
--
-- O resto do contrato da 173 fica igual. `acesso_ate` é só informação: quem
-- tira o acesso continua sendo o `customer.subscription.deleted`, que derruba
-- `futebol_subscription_status`. A data nunca vira portão, então um atraso do
-- webhook não deixa ninguém fora antes da hora.
-- ============================================================================

alter table public.users
  add column if not exists futebol_subscription_period_end timestamptz,
  add column if not exists futebol_subscription_cancel_at timestamptz,
  add column if not exists futebol_subscription_cancel_at_period_end boolean not null default false;

comment on column public.users.futebol_subscription_period_end is
  'Futebol: fim do periodo atual no Stripe (no teste com cartao, o fim do teste). So informacao, nao e portao.';
comment on column public.users.futebol_subscription_cancel_at is
  'Futebol: quando a assinatura cancelada deixa de valer. So informacao, nao e portao.';
comment on column public.users.futebol_subscription_cancel_at_period_end is
  'Futebol: a assinatura foi cancelada para o fim do periodo.';

create or replace function public.get_futebol_access()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_started timestamptz;
  v_ends timestamptz;
  v_status text;
  v_situacao text;
  v_fim_com_cartao timestamptz;
  v_cancela_em timestamptz;
  v_teste_disponivel boolean;
begin
  -- Deslogado: bloqueado, CTA pra criar conta. O teste está disponível para
  -- quem ainda nem tem conta.
  if v_uid is null then
    return jsonb_build_object('state','anon','unlocked',false,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',true,'acesso_ate',null);
  end if;

  select u.futebol_trial_started_at, u.futebol_trial_ends_at,
         coalesce(u.futebol_subscription_status,'free'),
         u.stripe_subscription_status, u.stripe_trial_ends_at,
         u.futebol_subscription_cancel_at
    into v_started, v_ends, v_status, v_situacao, v_fim_com_cartao, v_cancela_em
  from public.users u where u.id = v_uid;

  v_teste_disponivel := v_started is null and nullif(trim(coalesce(v_situacao,'')),'') is null;

  -- Assinante. Se está no teste com cartão e há cobrança marcada, a tela conta
  -- o tempo até ela; senão é assinante pleno. Quem cancelou (no meio do teste
  -- ou depois) segue com acesso até o fim, e a tela mostra até quando (#589).
  if v_status = 'premium' then
    if v_situacao = 'trialing' and v_fim_com_cartao is not null and v_fim_com_cartao > now() then
      return jsonb_build_object('state','trial','unlocked',true,
        'days_left',greatest(0, ceil(extract(epoch from (v_fim_com_cartao - now())) / 86400.0)::int),
        'hours_left',greatest(0, ceil(extract(epoch from (v_fim_com_cartao - now())) / 3600.0)::int),
        'trial_ends_at',v_fim_com_cartao,'com_cartao',true,'teste_disponivel',false,'acesso_ate',null);
    end if;
    -- Data passada é webhook atrasado: o acesso segue até o `deleted` chegar,
    -- e a tela não anuncia um fim que já passou.
    if v_cancela_em is not null and v_cancela_em <= now() then
      v_cancela_em := null;
    end if;
    return jsonb_build_object('state','subscribed','unlocked',true,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',false,'acesso_ate',v_cancela_em);
  end if;

  -- Sem relógio gravado: não larga mais nada. Logado e sem acesso.
  if v_started is null then
    return jsonb_build_object('state','locked','unlocked',false,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',v_teste_disponivel,'acesso_ate',null);
  end if;

  -- Relógio antigo (ou dado pelo sócio). Defesa para a linha que não deveria
  -- existir: conta do início DESTA pessoa, e não de agora.
  if v_ends is null then
    v_ends := v_started + public.futebol_trial_duracao();
  end if;

  if now() < v_ends then
    return jsonb_build_object('state','trial','unlocked',true,
      'days_left',greatest(0, ceil(extract(epoch from (v_ends - now())) / 86400.0)::int),
      'hours_left',greatest(0, ceil(extract(epoch from (v_ends - now())) / 3600.0)::int),
      'trial_ends_at',v_ends,'com_cartao',false,'teste_disponivel',false,'acesso_ate',null);
  end if;

  return jsonb_build_object('state','expired','unlocked',false,'days_left',0,'hours_left',0,
    'trial_ends_at',v_ends,'com_cartao',false,'teste_disponivel',false,'acesso_ate',null);
end $function$;

revoke execute on function public.get_futebol_access() from public;
grant execute on function public.get_futebol_access() to anon, authenticated, service_role;

comment on function public.get_futebol_access() is
  'O estado do acesso ao futebol para a tela: anon, locked, trial (antigo ou com cartao), expired, subscribed (com acesso_ate quando cancelada). Desde a 173 NAO larga relogio.';
