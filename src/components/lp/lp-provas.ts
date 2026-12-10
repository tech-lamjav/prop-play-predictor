// ============================================================
// Provas da LP, todas com dado real do mart de futebol (schema `futebol` no
// Postgres de produção, espelho do BigQuery). Nada estimado, nada inventado.
// Os textos ao redor estão no catálogo `lp`; aqui só ficam os números.
//
// Consultado em 28/07/2026:
//   select count(*) from futebol.fact_fixtures                  -> 5949
//   select count(*) from futebol.dim_leagues                    -> 22
//   select count(*) from futebol.fact_value_opportunities_hist  -> 1347
//
// ⚠️ A spec #595 (#600) pede a reconsulta em produção antes de a LP ir ao ar.
// Ao atualizar, mude os números E a data: a página mostra "consultados em",
// e número velho em página de venda é passivo, não detalhe.
// ============================================================

/** Quando os números foram consultados (AAAA-MM-DD). Aparece na página. */
export const NUMEROS_CONSULTADOS_EM = "2026-07-28";

export const NUMEROS_DA_PLATAFORMA = {
  jogos: 5949,
  campeonatos: 22,
  oportunidades: 1347,
  filtros: 10,
} as const;

/**
 * Oportunidade real que a plataforma publicou e que já foi liquidada. Os campos
 * são exatamente os que estavam no mart no dia, incluindo o Score que o sistema
 * deu na época. Fonte: futebol.fact_value_opportunities_hist + fact_fixtures.
 *
 * Um exemplo não é média, e a gente não publica taxa de acerto: a ressalva vai
 * colada no bilhete. O nome da casa de aposta não aparece de propósito.
 */
export const BILHETE_REAL = {
  data: "2026-07-10",
  score: 80,
  chance: 60.1,
  odd: 1.75,
  nCasas: 14,
  placar: "2 × 1",
} as const;
