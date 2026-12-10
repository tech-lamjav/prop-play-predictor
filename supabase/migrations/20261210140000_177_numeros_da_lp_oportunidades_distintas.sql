-- ============================================================================
-- 177 — "oportunidades publicadas" conta oportunidades, não versões (#600)
-- ============================================================================
-- A 176 contava as LINHAS de futebol.fact_value_opportunities_hist. Essa
-- tabela é um snapshot (dbt): cada oportunidade ganha uma versão nova a cada
-- mudança de odd ou de Score ao longo do dia. No staging, isso deu 250.713
-- "oportunidades" quando o produto publicou 3.818. Número assim na página de
-- venda é inflado, e é exatamente o que a LP promete não fazer.
--
-- A regra passa a ser a MESMA da get_futebol_value_history (162), que é o
-- histórico que o próprio produto mostra: uma por `opportunity_key`, na versão
-- que estava no ar no apito, só de jogo encerrado (FT, AET, PEN).
-- ============================================================================

create or replace function public.get_lp_numeros()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'jogos', (
      select count(*)
        from futebol.fact_fixtures f
       where f.kickoff_utc is not null
         and f.kickoff_utc <= (now() at time zone 'UTC')
    ),
    'campeonatos', (
      select count(distinct f.competition)
        from futebol.fact_fixtures f
       where f.kickoff_utc is not null
         and f.kickoff_utc <= (now() at time zone 'UTC')
    ),
    'oportunidades', (
      select count(distinct h.opportunity_key)
        from futebol.fact_value_opportunities_hist h
        join futebol.fact_fixtures fx on fx.fixture_id = h.fixture_id
       where fx.kickoff_utc < (now() at time zone 'UTC')
         and fx.status_short in ('FT', 'AET', 'PEN')
         and h.dbt_valid_from <= fx.kickoff_utc
         and (h.dbt_valid_to is null or fx.kickoff_utc < h.dbt_valid_to)
    ),
    'consultado_em', now()
  );
$function$;

comment on function public.get_lp_numeros() is
  'Numeros da faixa da LP de anuncio (#600): jogos ja apitados, campeonatos e oportunidades publicadas (uma por opportunity_key, versao do apito, jogo encerrado; mesma regra da get_futebol_value_history). Sem dado pessoal.';

revoke execute on function public.get_lp_numeros() from public;
grant execute on function public.get_lp_numeros() to anon, authenticated, service_role;
