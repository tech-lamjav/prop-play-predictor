// ============================================================
// stake.ts — parsing do valor da aposta (código PURO)
// ============================================================
// Extraído de index.ts na Onda 3 (move-only) pra ser testável no CI
// (supabase/functions/tests/stake.test.ts). Regra-mestra do fluxo de valor
// (item 15): a decisão é pela FORMA da mensagem — número puro × resto —
// nunca pelo tempo. Um registro de aposta real nunca é só um número.
//
// #625: em peso colombiano a aposta é "20.000" ou "20 mil", e o ponto ali é
// separador de milhar, não de decimal. O antigo `replace(",", ".")` lia
// "20.000" como 20. A regra agora é pela forma do número:
//   - "1.234,56" / "1,234.56": o último separador é o decimal;
//   - "20.000" / "1.500.000": grupos de exatamente 3 dígitos = milhar;
//   - "50,00" / "12.5": separador único seguido de 1 ou 2 dígitos = decimal.

/** O teto padrão (em real). Para outras moedas o chamador passa o seu. */
export const TETO_PADRAO = 1_000_000

/** Converte o número escrito do jeito da pessoa. null se não houver número. */
export function lerNumero(texto: string): number | null {
  const m = String(texto ?? "").match(/\d[\d.,]*/)
  if (!m) return null
  const bruto = m[0].replace(/[.,]+$/, "")
  const ultimoPonto = bruto.lastIndexOf(".")
  const ultimaVirgula = bruto.lastIndexOf(",")
  let normal: string
  if (ultimoPonto >= 0 && ultimaVirgula >= 0) {
    // os dois aparecem: o último é o decimal, o outro é milhar
    const dec = ultimoPonto > ultimaVirgula ? "." : ","
    const mil = dec === "." ? "," : "."
    normal = bruto.split(mil).join("").replace(dec, ".")
  } else if (ultimoPonto >= 0 || ultimaVirgula >= 0) {
    const sep = ultimoPonto >= 0 ? "." : ","
    const partes = bruto.split(sep)
    const ehMilhar = partes.length > 2 ||
      (partes[1].length === 3 && partes[0].length <= 3 && partes[0] !== "0")
    normal = ehMilhar ? partes.join("") : `${partes[0]}.${partes.slice(1).join("")}`
  } else {
    normal = bruto
  }
  let v = parseFloat(normal)
  if (!Number.isFinite(v)) return null
  // "20 mil", "20k", "20 lucas" (gíria colombiana para mil pesos)
  const depois = String(texto).slice((m.index ?? 0) + m[0].length)
  if (/^\s*(mil\b|k\b|lucas?\b)/i.test(depois)) v *= 1000
  return v
}

// número do texto do usuário (force reply do "Outro valor"): "R$ 50", "50,00",
// "50 reais", "$ 20.000", "20 mil pesos"
export function parseStake(text: string, teto: number = TETO_PADRAO): number | null {
  const v = lerNumero(text)
  if (v === null) return null
  return v > 0 && v <= teto ? v : null
}

// número PURO (com enfeites monetários no máximo): candidato a resposta de
// valor. Qualquer palavra além das de dinheiro desarma — print e aposta em
// texto seguem pro fluxo normal de extração.
export function isBareNumber(text: string): boolean {
  return /^\s*(r\$|cop|\$)?\s*\d[\d.,]*\s*(mil|k|lucas?)?\s*(reais|conto|pila|paus|pesos?|cop)?\s*$/i
    .test(String(text ?? ""))
}
