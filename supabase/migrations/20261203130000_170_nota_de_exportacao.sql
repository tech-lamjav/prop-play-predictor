-- 20261203130000_170_nota_de_exportacao
--
-- Cada venda na Colômbia ganha a sua NFS-e de exportação.
--
-- Spec na issue #565, ticket #570.
--
-- A receita de exportação só é isenta de PIS, COFINS e ISS com uma NFS-e de
-- exportação por cobrança, pelo valor BRUTO em reais apurado pelo Stripe (o
-- `valor` deste registro), emitida até o último dia do mês. Decisão da
-- Contabilizei de 03/12/2026: o Banco Central não publica PTAX para o peso, e a
-- nota usa o valor que o Stripe converteu.
--
-- ── O NÚMERO DA NOTA MORA NO PAGAMENTO ──────────────────────────────────────
-- Uma cobrança, uma nota. Guardar o número na própria linha do pagamento é o
-- que torna "duas notas para a mesma cobrança" impossível por construção, e
-- não por cuidado de quem registra.
--
-- Enquanto o envio automático ao Emissor Nacional não existe (#566), quem
-- emite é um sócio, no portal, e registra o número aqui pela função abaixo.
-- Quando o envio automático chegar, ele grava no mesmo lugar.
--
-- ── NÃO HÁ COLUNA DE SITUAÇÃO ───────────────────────────────────────────────
-- Pendente é "venda em outra moeda sem número de nota", e isso se calcula. Uma
-- coluna de situação poderia discordar do número; o número não discorda de
-- si mesmo.

alter table public.crm_pagamento
  add column if not exists nota_numero text;

alter table public.crm_pagamento
  add column if not exists nota_emitida_em date;

comment on column public.crm_pagamento.nota_numero is
  'O numero da NFS-e de exportacao desta cobranca. Nulo em venda em outra moeda quer dizer nota pendente.';

comment on column public.crm_pagamento.nota_emitida_em is
  'O dia em que a NFS-e de exportacao foi emitida.';

-- Número e dia andam juntos: um sem o outro não diz quando a nota existiu.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_nota_completa;

alter table public.crm_pagamento
  add constraint crm_pagamento_nota_completa
  check ((nota_numero is null) = (nota_emitida_em is null));

-- Nota de exportação é só da venda para fora. Pagamento em real não leva.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_nota_so_exportacao;

alter table public.crm_pagamento
  add constraint crm_pagamento_nota_so_exportacao
  check (nota_numero is null or moeda <> 'BRL');

/*
 * Um sócio registra a nota que emitiu no portal do Emissor Nacional.
 *
 * ⚠️ Recusa registrar de novo: a nota de uma cobrança não se troca por cima.
 * Uma nota emitida errada se cancela no portal, e o conserto aqui é decisão de
 * quem cuida do banco, e não um clique.
 */
create or replace function public.crm_registrar_nota_de_exportacao(
  p_pagamento_id uuid,
  p_numero text,
  p_emitida_em date default current_date
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_moeda text;
  v_numero_atual text;
begin
  if not public.eh_socio() then
    raise exception 'apenas socios';
  end if;

  if p_numero is null or btrim(p_numero) = '' then
    raise exception 'numero da nota vazio';
  end if;

  select p.moeda, p.nota_numero
    into v_moeda, v_numero_atual
    from public.crm_pagamento p
   where p.id = p_pagamento_id
     for update;

  if v_moeda is null then
    raise exception 'pagamento nao encontrado';
  end if;

  if v_moeda = 'BRL' then
    raise exception 'pagamento em real nao leva nota de exportacao';
  end if;

  if v_numero_atual is not null then
    raise exception 'nota ja registrada para esta cobranca';
  end if;

  update public.crm_pagamento
     set nota_numero = btrim(p_numero),
         nota_emitida_em = coalesce(p_emitida_em, current_date)
   where id = p_pagamento_id;
end;
$function$;

revoke execute on function public.crm_registrar_nota_de_exportacao(uuid, text, date) from public, anon, authenticated;
grant execute on function public.crm_registrar_nota_de_exportacao(uuid, text, date) to authenticated;
