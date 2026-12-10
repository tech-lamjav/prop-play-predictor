import type { diario as referencia } from "../pt/diario.ts";

export const diario: typeof referencia = {
  titulo: (p) =>
    `⚽ <b>Las oportunidades de hoy</b> · ${p.n} ${p.n === 1 ? "partido" : "partidos"} con valor`,
  rodape: "<i>Score de 0 a 100: cuanto más alto, más confianza en la lectura.</i>",
  ctaUma: "Ver por qué esta oportunidad →",
  ctaVarias: "Ver el porqué de cada oportunidad →",
};
