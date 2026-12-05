-- ============================================================================
-- 173 — o futebol para de dar 48 horas ao abrir (#576)
-- ============================================================================
-- O teste grátis passou a ser do Stripe (#573): 3 dias, com cartão no
-- checkout. Até aqui, `get_futebol_access` largava um relógio de 48 horas na
-- primeira vez que a pessoa logada abria o módulo. Esta migration tira isso.
--
-- O que muda no contrato:
--
--   · quem nunca teve relógio e não assina passa a receber `locked` — logado,
--     sem acesso — em vez de ganhar 48 horas;
--   · `teste_disponivel` diz se a pessoa ainda pode testar no checkout, para a
--     tela não prometer um teste que ela não vai ganhar;
--   · quem está no teste com cartão (`trialing` no Stripe) aparece como
--     `trial`, com o fim lido de `stripe_trial_ends_at` (172) e `com_cartao`
--     verdadeiro. A tela conta o tempo e diz quando vem a cobrança.
--
-- O que NÃO muda, decisão de 05/12/2026:
--
--   · quem já tem relógio gravado — teste antigo no meio, ou teste dado pelo
--     sócio na ficha — segue exatamente como estava: `trial` até o fim, depois
--     `expired`. Nada nesta migration toca `futebol_trial_*`;
--   · o portão (`futebol_acesso_vigente`, `futebol_acesso_do_chamador`) não é
--     redefinido. Quem está em `trialing` já é `premium` pelo webhook.
--
-- `teste_disponivel` olha só o banco: sem relógio antigo e sem situação de
-- assinatura gravada. O checkout confere também o histórico no Stripe e, na
-- divergência, ele vence — a tela pode prometer um teste que o Stripe nega
-- para quem assinou antes de a situação crua ser gravada (151). É raro, e o
-- erro vai para o lado de cobrar.
--
-- `futebol_trial_duracao` fica: o sócio ainda dá teste na ficha com ela.
-- ============================================================================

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
  v_teste_disponivel boolean;
begin
  -- Deslogado: bloqueado, CTA pra criar conta. O teste está disponível para
  -- quem ainda nem tem conta.
  if v_uid is null then
    return jsonb_build_object('state','anon','unlocked',false,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',true);
  end if;

  select u.futebol_trial_started_at, u.futebol_trial_ends_at,
         coalesce(u.futebol_subscription_status,'free'),
         u.stripe_subscription_status, u.stripe_trial_ends_at
    into v_started, v_ends, v_status, v_situacao, v_fim_com_cartao
  from public.users u where u.id = v_uid;

  v_teste_disponivel := v_started is null and nullif(trim(coalesce(v_situacao,'')),'') is null;

  -- Assinante. Se está no teste com cartão e há cobrança marcada, a tela conta
  -- o tempo até ela; senão é assinante pleno (inclui quem cancelou no meio do
  -- teste: acesso até o fim, sem cobrança a anunciar).
  if v_status = 'premium' then
    if v_situacao = 'trialing' and v_fim_com_cartao is not null and v_fim_com_cartao > now() then
      return jsonb_build_object('state','trial','unlocked',true,
        'days_left',greatest(0, ceil(extract(epoch from (v_fim_com_cartao - now())) / 86400.0)::int),
        'hours_left',greatest(0, ceil(extract(epoch from (v_fim_com_cartao - now())) / 3600.0)::int),
        'trial_ends_at',v_fim_com_cartao,'com_cartao',true,'teste_disponivel',false);
    end if;
    return jsonb_build_object('state','subscribed','unlocked',true,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',false);
  end if;

  -- Sem relógio gravado: não larga mais nada. Logado e sem acesso.
  if v_started is null then
    return jsonb_build_object('state','locked','unlocked',false,'days_left',null,'hours_left',null,
      'trial_ends_at',null,'com_cartao',false,'teste_disponivel',v_teste_disponivel);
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
      'trial_ends_at',v_ends,'com_cartao',false,'teste_disponivel',false);
  end if;

  return jsonb_build_object('state','expired','unlocked',false,'days_left',0,'hours_left',0,
    'trial_ends_at',v_ends,'com_cartao',false,'teste_disponivel',false);
end $function$;

revoke execute on function public.get_futebol_access() from public;
grant execute on function public.get_futebol_access() to anon, authenticated, service_role;

comment on function public.get_futebol_access() is
  'O estado do acesso ao futebol para a tela: anon, locked, trial (antigo ou com cartao), expired, subscribed. Desde a 173 NAO larga relogio: o teste novo e do Stripe, com cartao.';
