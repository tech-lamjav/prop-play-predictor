// ============================================================================
// shared/formato-da-pessoa.ts — números e horas no jeito de quem lê
// ============================================================================
// O texto da mensagem sai do catálogo do idioma; o DINHEIRO sai daqui, pela
// moeda da pessoa. As duas réguas são diferentes de propósito, e a diferença
// está escrita no glossário (CONTEXT.md, "Vocabulario en español"): a cotação
// e a linha seguem o setor e usam ponto em qualquer país; o dinheiro da própria
// pessoa segue a moeda dela.
// ============================================================================

import { localeDaMoeda } from "./paises.ts";
import type { ContextoDaPessoa } from "./contexto-da-pessoa.ts";

/**
 * Moedas que se escrevem sem centavos no dia a dia. Um "$ 20.000,00" em peso
 * colombiano é correto e ninguém escreve assim; um "R$ 50" em real perde a
 * informação dos centavos quando eles existem. Valor quebrado mostra centavos
 * em qualquer moeda.
 */
const SEM_CENTAVOS = new Set(["COP", "CLP", "PYG", "JPY"]);

/** O valor na moeda da pessoa: "R$ 50,00", "$ 20.000". */
export function dinheiro(
  valor: number,
  contexto: Pick<ContextoDaPessoa, "moeda">,
): string {
  const v = Number.isFinite(valor) ? valor : 0;
  const semCentavos = SEM_CENTAVOS.has(contexto.moeda) && Number.isInteger(v);
  try {
    return new Intl.NumberFormat(localeDaMoeda(contexto.moeda), {
      style: "currency",
      currency: contexto.moeda,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: semCentavos ? 0 : 2,
      maximumFractionDigits: semCentavos ? 0 : 2,
    }).format(v);
  } catch {
    // Moeda que o motor não conhece: o código na frente ainda é legível.
    return `${contexto.moeda} ${v.toFixed(2)}`;
  }
}

/**
 * Um valor redondo e plausível para EXEMPLO em cada moeda.
 *
 * O exemplo copiável das boas-vindas é para a pessoa trocar os times e mandar.
 * "R$ 50" faz sentido; "$ 50" em peso colombiano é troco de bala, e um exemplo
 * implausível ensina errado. Moeda fora da lista usa 50.
 */
const VALOR_DE_EXEMPLO: Readonly<Record<string, number>> = {
  BRL: 50,
  COP: 20000,
  CLP: 5000,
  ARS: 5000,
  PYG: 50000,
  MXN: 200,
  PEN: 20,
  UYU: 400,
  DOP: 500,
  CRC: 5000,
  GTQ: 100,
  BOB: 50,
  VES: 500,
  JPY: 1000,
};

export function valorDeExemplo(contexto: Pick<ContextoDaPessoa, "moeda">): string {
  const valor = VALOR_DE_EXEMPLO[contexto.moeda] ?? 50;
  const texto = dinheiro(valor, contexto);
  // O exemplo é copiado e mandado de volta: sem centavos ele lê melhor e o
  // extrator entende igual.
  return Number.isInteger(valor) ? texto.replace(/[.,]00(?=\D*$)/, "") : texto;
}
