// ============================================================
// Provas da LP com dado real do mart de futebol. Os textos ao redor estão no
// catálogo `lp`; aqui fica só o bilhete.
//
// Os números da faixa (jogos, campeonatos, oportunidades) NÃO moram mais
// aqui: vêm do mart na hora, pela get_lp_numeros (migration 176, #600).
// ============================================================

/** Quantos filtros a análise aplica por jogo. É do produto, não do mart. */
export const FILTROS_POR_JOGO = 10;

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
