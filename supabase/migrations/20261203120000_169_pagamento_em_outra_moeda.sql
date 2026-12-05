-- 20261203120000_169_pagamento_em_outra_moeda
--
-- O pagamento passa a saber em que moeda o cliente pagou.
--
-- Spec na issue #565, ticket #567.
--
-- A venda na Colômbia é cobrada em peso colombiano, com o IVA de 19% dentro do
-- preço. Até aqui o webhook RECUSAVA toda fatura que não fosse em real, e uma
-- venda em peso seria cobrada e sumiria do registro.
--
-- ── `valor` CONTINUA SENDO REAIS ─────────────────────────────────────────────
-- É o número que a receita do CRM soma, e somar moedas diferentes não dá número
-- nenhum. Para a venda em peso, `valor` é o que o Stripe CREDITOU em reais — o
-- câmbio que ele fez de verdade, lido da transação de saldo —, e não uma
-- conversão nossa.
--
-- O que o cliente pagou na moeda dele, e quanto disso é IVA, ficam ao lado. São
-- os números da declaração do IVA na DIAN, que é em peso.
--
-- ── NADA MUDA PARA O QUE JÁ EXISTE ──────────────────────────────────────────
-- Toda linha existente foi paga em real, e o padrão diz isso. As colunas novas
-- nascem nulas para elas, e a regra abaixo exige que continuem nulas: pagamento
-- em real não tem "valor original" diferente do valor.

alter table public.crm_pagamento
  add column if not exists moeda text not null default 'BRL';

alter table public.crm_pagamento
  add column if not exists valor_original numeric(12, 2);

alter table public.crm_pagamento
  add column if not exists iva_original numeric(12, 2);

alter table public.crm_pagamento
  add column if not exists pais_cobranca text;

comment on column public.crm_pagamento.moeda is
  'A moeda em que o CLIENTE pagou. O valor continua sendo reais em qualquer caso: e o que a receita soma.';

comment on column public.crm_pagamento.valor_original is
  'O que o cliente pagou, na moeda dele. Nulo quando a moeda e real.';

comment on column public.crm_pagamento.iva_original is
  'Quanto do que o cliente pagou e IVA, na moeda dele. E o numero da declaracao na DIAN. Nulo quando a moeda e real.';

comment on column public.crm_pagamento.pais_cobranca is
  'O pais do endereco de cobranca informado no checkout: a origem declarada, evidencia de terceiro de que o servico foi usado fora.';

-- Só as moedas que o webhook sabe ler. Outra moeda entrando aqui seria uma
-- venda que ninguém preparou para declarar.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_moeda_conhecida;

alter table public.crm_pagamento
  add constraint crm_pagamento_moeda_conhecida
  check (moeda in ('BRL', 'COP'));

-- Em real, nada de original; em outra moeda, original e IVA obrigatórios. Sem
-- o IVA, a linha não serve para a declaração, que é metade do motivo de ela
-- existir.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_original_da_moeda;

alter table public.crm_pagamento
  add constraint crm_pagamento_original_da_moeda
  check (
    (moeda = 'BRL' and valor_original is null and iva_original is null)
    or (moeda <> 'BRL' and valor_original > 0 and iva_original >= 0)
  );

alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_pais_cobranca_iso;

alter table public.crm_pagamento
  add constraint crm_pagamento_pais_cobranca_iso
  check (pais_cobranca is null or pais_cobranca ~ '^[A-Z]{2}$');

-- O relatório da DIAN lê por moeda e por dia do pagamento.
create index if not exists idx_crm_pagamento_moeda_pago_em
  on public.crm_pagamento(moeda, pago_em)
  where moeda <> 'BRL';
