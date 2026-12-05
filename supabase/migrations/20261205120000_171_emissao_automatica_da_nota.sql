-- 20261205120000_171_emissao_automatica_da_nota
--
-- A NFS-e de exportação passa a ser emitida por um script local (#566).
--
-- Decisão de 03/12/2026: o script roda no computador de um sócio, uma vez por
-- dia, com o certificado A1 lido em memória. O certificado não sobe para a
-- nuvem. Ele busca as cobranças sem nota, manda cada DPS ao Emissor Nacional e
-- grava aqui o número da nota que voltou. A emissão à mão (migration 170)
-- continua valendo para quando o script não puder rodar.
--
-- ── POR QUE RESERVAR O NÚMERO DA DPS ANTES DE ENVIAR ───────────────────────
-- O risco caro da emissão automática é emitir DUAS notas para a mesma cobrança:
-- o envio dá certo, a máquina cai antes de gravar o número, e na volta o script
-- manda de novo. A DPS tem identificador próprio (município + CNPJ + série +
-- número), e o Emissor Nacional recusa um identificador repetido. Então o
-- número da DPS é reservado e GRAVADO aqui antes do envio: na volta, o script
-- reenvia com o MESMO número e, se a nota já existir, apenas a consulta.
--
-- As duas funções são só do script, que entra com a chave de serviço. Nenhum
-- usuário logado as chama, nem sócio.

alter table public.crm_pagamento
  add column if not exists nota_dps bigint;

alter table public.crm_pagamento
  add column if not exists nota_chave text;

comment on column public.crm_pagamento.nota_dps is
  'O numero da DPS reservado para esta cobranca antes do envio ao Emissor Nacional. Uma cobranca, um numero.';

comment on column public.crm_pagamento.nota_chave is
  'A chave de acesso (50 posicoes) da NFS-e emitida pelo Emissor Nacional.';

-- Dois pagamentos nunca dividem uma DPS.
create unique index if not exists idx_crm_pagamento_nota_dps
  on public.crm_pagamento (nota_dps)
  where nota_dps is not null;

-- A DPS e a chave são da nota de exportação: pagamento em real não leva.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_dps_so_exportacao;

alter table public.crm_pagamento
  add constraint crm_pagamento_dps_so_exportacao
  check ((nota_dps is null and nota_chave is null) or moeda <> 'BRL');

-- Chave sem número de nota não diz qual nota existe.
alter table public.crm_pagamento
  drop constraint if exists crm_pagamento_chave_com_numero;

alter table public.crm_pagamento
  add constraint crm_pagamento_chave_com_numero
  check (nota_chave is null or nota_numero is not null);

create sequence if not exists public.crm_nota_dps_seq start 1;

revoke all on sequence public.crm_nota_dps_seq from public, anon, authenticated;

/*
 * Reserva o número da DPS de uma cobrança, ou devolve o já reservado.
 *
 * ⚠️ Devolver o MESMO número na segunda chamada é o que impede a nota em
 * dobro: um envio repetido cai no identificador já usado, e não numa DPS nova.
 */
create or replace function public.crm_reservar_dps(p_pagamento_id uuid)
returns bigint
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_moeda text;
  v_numero text;
  v_dps bigint;
begin
  select p.moeda, p.nota_numero, p.nota_dps
    into v_moeda, v_numero, v_dps
    from public.crm_pagamento p
   where p.id = p_pagamento_id
     for update;

  if v_moeda is null then
    raise exception 'pagamento nao encontrado';
  end if;

  if v_moeda = 'BRL' then
    raise exception 'pagamento em real nao leva nota de exportacao';
  end if;

  if v_numero is not null then
    raise exception 'nota ja registrada para esta cobranca';
  end if;

  if v_dps is null then
    v_dps := nextval('public.crm_nota_dps_seq');
    update public.crm_pagamento
       set nota_dps = v_dps
     where id = p_pagamento_id;
  end if;

  return v_dps;
end;
$function$;

revoke execute on function public.crm_reservar_dps(uuid) from public, anon, authenticated;
grant execute on function public.crm_reservar_dps(uuid) to service_role;

/*
 * Grava a nota que o Emissor Nacional devolveu.
 *
 * Recusa gravar por cima, como a função do sócio: nota errada se cancela no
 * portal, e o conserto aqui é decisão de quem cuida do banco.
 */
create or replace function public.crm_registrar_nota_emitida(
  p_pagamento_id uuid,
  p_numero text,
  p_chave text,
  p_emitida_em date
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
  if p_numero is null or btrim(p_numero) = '' then
    raise exception 'numero da nota vazio';
  end if;

  if p_chave is null or p_chave !~ '^[0-9]{50}$' then
    raise exception 'chave de acesso invalida';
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
         nota_chave = p_chave,
         nota_emitida_em = coalesce(p_emitida_em, current_date)
   where id = p_pagamento_id;
end;
$function$;

revoke execute on function public.crm_registrar_nota_emitida(uuid, text, text, date) from public, anon, authenticated;
grant execute on function public.crm_registrar_nota_emitida(uuid, text, text, date) to service_role;
