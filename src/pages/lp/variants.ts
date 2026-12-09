import type { Mercado } from '@/config/lp-mercados';

// ============================================================
// Registro das landing pages de anúncio (#596, spec #595).
//
// Uma entrada por URL. Cada LP tem:
//   · um MERCADO (co ou br), que decide o idioma com que ela abre e a moeda do
//     preço (ver src/config/lp-mercados.ts);
//   · uma HEADLINE, que é o eixo do teste A/B:
//       dados  → A, o mecanismo ("veja quantos dados apontam pro mesmo lado")
//       risco  → B, risco zero ("se não servir, cancela e não paga nada")
//       valor  → C, o valor ("só achar a odd que paga mais do que o risco")
//
// Toda a copy mora no catálogo `lp` (pt e es), pela chave da headline. Aqui só
// fica a estrutura, que não se traduz.
//
// As quatro LPs antigas, uma por gancho do documento de copy (mais-razoes,
// estatistica-sozinha, sem-metodo, mais-clareza), saíram: eram do teste de 48
// horas sem cartão, só em português, e não havia tráfego apontando para elas.
// Os ângulos delas voltam como headlines novas quando houver tráfego para
// comparar (ver Out of Scope do #595).
// ============================================================

export type Headline = 'dados' | 'risco' | 'valor';

export interface LpVariant {
  slug: string;
  mercado: Mercado;
  headline: Headline;
}

const MERCADOS: Mercado[] = ['co', 'br'];
const HEADLINES: Headline[] = ['dados', 'risco', 'valor'];

/** Todas as combinações: `co-dados`, `co-risco`, …, `br-valor`. */
export const LP_VARIANTS: LpVariant[] = MERCADOS.flatMap((mercado) =>
  HEADLINES.map((headline) => ({ slug: `${mercado}-${headline}`, mercado, headline })),
);

export function findVariant(slug: string | undefined): LpVariant | undefined {
  return LP_VARIANTS.find((v) => v.slug === slug);
}
