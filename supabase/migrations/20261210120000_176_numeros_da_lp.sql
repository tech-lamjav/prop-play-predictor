-- ============================================================================
-- 176 — os números da LP vêm do mart, na hora (#600)
-- ============================================================================
-- A faixa de números da LP de anúncio era fixa no código, copiada de uma
-- consulta de 28/07/2026. Número velho em página de venda é passivo, e a
-- página diz "números da plataforma": tem de ser o que a plataforma tem.
--
-- Esta função conta no mart, a cada chamada:
--
--   · jogos       — jogos do mart cujo apito JÁ ACONTECEU. O mart traz a
--                   tabela da temporada inteira, e jogo futuro ainda não foi
--                   analisado: contá-lo inflaria o número;
--   · campeonatos — competições distintas presentes nos jogos;
--   · oportunidades — oportunidades publicadas no histórico.
--
-- São contagens sobre tabelas pequenas (milhares de linhas), sem dado de
-- pessoa nenhuma. Por isso a função é pública, como a get_futebol_competitions
-- (092): o visitante da LP não tem conta.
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
         and f.kickoff_utc <= now()
    ),
    'campeonatos', (
      select count(distinct f.competition)
        from futebol.fact_fixtures f
       where f.kickoff_utc is not null
         and f.kickoff_utc <= now()
    ),
    'oportunidades', (
      select count(*) from futebol.fact_value_opportunities_hist
    ),
    'consultado_em', now()
  );
$function$;

comment on function public.get_lp_numeros() is
  'Numeros da faixa da LP de anuncio (#600): jogos ja apitados, campeonatos e oportunidades publicadas, contados no mart na hora. Sem dado pessoal.';

revoke execute on function public.get_lp_numeros() from public;
grant execute on function public.get_lp_numeros() to anon, authenticated, service_role;
