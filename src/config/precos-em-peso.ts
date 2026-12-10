/**
 * O preço que a conta colombiana vê antes de pagar (#568).
 *
 * ⚠️ QUEM COBRA É O SERVIDOR. A função de checkout troca o preço em real pelo
 * preço em peso olhando o país declarado no cadastro. Isto aqui é só o que a
 * tela MOSTRA, e por isso as duas configurações precisam andar juntas: o valor
 * de cada variável abaixo tem de ser o valor do preço em peso cadastrado no
 * Stripe para o mesmo plano.
 *
 * Sem a variável, a tela mostra o preço em real — e o servidor, sem o preço em
 * peso, recusa o checkout colombiano em vez de cobrar em real. A tela nunca
 * promete um preço que o servidor não cobra.
 *
 * O país é o DECLARADO no cadastro, o mesmo que o servidor lê. Não é a moeda
 * de exibição (que a pessoa pode trocar à vontade) nem o país do IP.
 */

export type PlanoVendidoEmPeso = 'entrada' | 'essencial';

const COLOMBIA = 'CO';

function lerPreco(bruto: unknown): number | null {
  const n = Number(bruto);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** O preço mensal em peso de cada plano, como está configurado (nulo sem a
 *  variável). Também alimenta o JSON-LD de /es/planos (#635). */
export const PRECO_EM_PESO: Record<PlanoVendidoEmPeso, number | null> = {
  entrada: lerPreco(import.meta.env.VITE_PRECO_COP_ENTRADA),
  essencial: lerPreco(import.meta.env.VITE_PRECO_COP_ESSENCIAL),
};

/** A conta declarou Colômbia no cadastro. */
export function ehContaColombiana(paisDeclarado: unknown): boolean {
  return typeof paisDeclarado === 'string' && paisDeclarado.trim().toUpperCase() === COLOMBIA;
}

/**
 * O preço mensal em peso de um plano, já escrito ("42.900"), ou nulo quando a
 * conta não é colombiana ou o preço não está configurado.
 *
 * Sem casas decimais: o peso colombiano não usa centavos na prática.
 */
export function precoEmPeso(
  plano: string,
  paisDeclarado: unknown,
  precos: Record<string, number | null> = PRECO_EM_PESO,
): string | null {
  if (!ehContaColombiana(paisDeclarado)) return null;
  const valor = precos[plano];
  if (!valor) return null;
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(valor);
}
