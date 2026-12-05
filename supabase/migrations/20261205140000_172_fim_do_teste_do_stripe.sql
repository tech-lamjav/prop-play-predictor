-- ============================================================================
-- 172 — o fim do teste com cartão, como o Stripe relatou (#575)
-- ============================================================================
-- O teste grátis passou a ser do Stripe (#573): 3 dias, cartão no checkout,
-- cobrança sozinha no fim. O acesso durante o teste já funciona pelo webhook —
-- `trialing` libera, como `active`. O que faltava é a DATA: a tela precisa dizer
-- quando a cobrança vem, e o aviso de 24h antes precisa saber quem avisar.
--
-- Coluna separada de `futebol_trial_ends_at`, de propósito. Aquela é o teste
-- ANTIGO, do banco, e é PORTÃO: `futebol_acesso_vigente` libera quem tem a data
-- no futuro. Esta é só informação — o portão do teste novo é a situação de
-- assinatura, que o webhook já grava. Reaproveitar a coluna antiga faria o
-- acesso continuar depois de um cancelamento no meio do teste, porque a data
-- seguiria no futuro.
-- ============================================================================

alter table public.users
  add column if not exists stripe_trial_ends_at timestamptz;

comment on column public.users.stripe_trial_ends_at is
  'Quando vem a primeira cobranca do teste com cartao do Stripe. Gravada pelo webhook; nula sem teste e nula se a pessoa cancelou no meio do teste. NAO e portao de acesso: quem libera durante o teste e a situacao trialing.';
