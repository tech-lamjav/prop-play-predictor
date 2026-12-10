// ============================================================
// tiers.ts — faixa e copy do resumo semanal (código PURO)
// ============================================================
// Extraído de index.ts na Onda 3 (move-only) pra ser testável no CI
// (supabase/functions/tests/weekly.test.ts). Sem side effects.
//
// #629: texto pelo catálogo do idioma (área `resumo`), valores na moeda da
// pessoa e unidades no separador decimal dela. Sem contexto, sai como antes.
import { esc } from "../shared/format.ts";
import { weeklyStreakLine } from "../shared/streak.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";
import { dinheiro } from "../shared/formato-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { localeDaMoeda } from "../shared/paises.ts";
import { mercadoNoIdioma } from "../shared/rotulo-do-palpite.ts";

// thresholds da faixa: com unidade, em u; sem unidade, em ROI
const POS_U = 0.5, NEG_U = -1.0;
const POS_ROI = 0.05, NEG_ROI = -0.10;

export type Tier = "positive" | "neutral" | "negative";

export interface WeeklyCandidate {
  user_id: string;
  chat_id: string;
  user_name: string | null;
  n_settled: number;
  total_stake: number;
  total_profit: number;
  unit_value_rs: number | null;
  best_market: string | null;
  best_market_profit: number | null;
}

const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");
const moneyAbs = (v: number, contexto: ContextoDaPessoa) =>
  dinheiro(Math.round(Math.abs(v) * 100) / 100, contexto);
const unitAbs = (v: number, contexto: ContextoDaPessoa) =>
  `${
    new Intl.NumberFormat(localeDaMoeda(contexto.moeda), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(Math.abs(v))
  }u`;
const pctAbs = (v: number) => `${Math.abs(v * 100).toFixed(0)}%`;

export function pickTier(profit: number, roi: number, unitRs: number | null): Tier {
  if (unitRs && unitRs > 0) {
    const u = profit / unitRs;
    if (u > POS_U) return "positive";
    if (u < NEG_U) return "negative";
    return "neutral";
  }
  if (roi > POS_ROI) return "positive";
  if (roi < NEG_ROI) return "negative";
  return "neutral";
}

function resultLine(c: WeeklyCandidate, roi: number, contexto: ContextoDaPessoa): string {
  const r = mensagens(contexto.idioma).resumo;
  const p = c.total_profit;
  const sg = sign(p);
  const valor = `${sg}${moneyAbs(p, contexto)}`;
  const roiTxt = `${sg}${pctAbs(roi)}`;
  if (c.unit_value_rs && c.unit_value_rs > 0) {
    return r.resultadoComUnidade({
      unidades: `${sg}${unitAbs(p / c.unit_value_rs, contexto)}`,
      valor,
      roi: roiTxt,
    });
  }
  return r.resultado({ valor, roi: roiTxt });
}

export function buildMessage(
  c: WeeklyCandidate,
  tier: Tier,
  roi: number,
  streakDays: number | null = null,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  const r = mensagens(contexto.idioma).resumo;
  const mkt = c.best_market
    ? r.melhorMercado({ mercado: esc(mercadoNoIdioma(c.best_market, contexto.idioma)) })
    : "";
  const vol = r.volume({ n: c.n_settled });
  // item 18: sequência só nas faixas positiva/neutra — na negativa NUNCA
  // (mesma régua do "melhor mercado": semana ruim não é hora de cutucar métrica)
  const streak = tier === "negative" ? null : weeklyStreakLine(streakDays, contexto.idioma);

  if (tier === "positive" || tier === "neutral") {
    return [
      r.cabecalho,
      resultLine(c, roi, contexto),
      `${vol}${mkt}`,
      ...(streak ? [streak] : []),
      "",
      tier === "positive" ? r.positiva : r.neutra,
    ].join("\n");
  }
  // negative — sem destacar "melhor mercado"; foco em processo e proteção
  return [
    r.cabecalho,
    resultLine(c, roi, contexto),
    vol,
    "",
    r.negativa,
  ].join("\n");
}
