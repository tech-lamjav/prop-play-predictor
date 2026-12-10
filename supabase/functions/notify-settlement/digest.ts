// ============================================================
// digest.ts — DM única pra rajada de auto-liquidações (código PURO)
// ============================================================
// Onda 5 da revisão de UX: apostador com 3+ apostas no mesmo jogo recebia
// 3+ DMs em sequência no apito — spam justamente pro usuário mais intenso.
// Com >= DIGEST_MIN auto-liquidações no mesmo run, vira UMA mensagem com
// [↩️ Corrigir] por aposta. <= 2 continua individual (mensagem rica, com
// placar). Perguntas (mercado não-computável) continuam individuais sempre —
// precisam dos botões Green/Red próprios.
//
// #626: o texto sai do catálogo do idioma da pessoa e o dinheiro, da moeda
// dela. Sem contexto, sai exatamente como antes.
// Testado no CI: supabase/functions/tests/digest.test.ts
import { esc } from "../shared/format.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";
import { dinheiro } from "../shared/formato-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import type { Candidate, Verdict } from "./verdict.ts";

export type SettleStatus = Exclude<Verdict, null>;
export interface DigestItem {
  bet: Candidate;
  verdict: SettleStatus;
}

export const DIGEST_MIN = 3;   // a partir de quantas auto-liquidações vira digest
const MAX_FIX_ROWS = 8;        // acima disso, Corrigir vai pro site (teto prático de teclado)

/** O valor na moeda da pessoa (real quando não há contexto). */
export const money = (v: number, contexto: ContextoDaPessoa = CONTEXTO_PADRAO) =>
  dinheiro(Math.round(v * 100) / 100, contexto);
const signedMoney = (v: number, contexto: ContextoDaPessoa) =>
  `${v < 0 ? "−" : "+"}${money(Math.abs(v), contexto)}`;

// lucro da aposta pelo veredito — espelha o profitForBet do app
export function profitForVerdict(stake: number, potentialReturn: number, v: SettleStatus): number {
  if (v === "won") return potentialReturn - stake;
  if (v === "lost") return -stake;
  if (v === "half_won") return (stake + potentialReturn) / 2 - stake;
  if (v === "half_lost") return -stake / 2;
  return 0; // void: devolvida
}

const EMOJI: Record<SettleStatus, string> = {
  won: "✅",
  lost: "❌",
  half_won: "✅",
  half_lost: "❌",
  void: "↔️",
};

// "2 green · 1 red · 1 anulada" — só o que existe, nesta ordem
export function digestCounts(items: DigestItem[], contexto: ContextoDaPessoa = CONTEXTO_PADRAO): string {
  const l = mensagens(contexto.idioma).liquidacao;
  const order: SettleStatus[] = ["won", "lost", "half_won", "half_lost", "void"];
  const parts: string[] = [];
  for (const v of order) {
    const n = items.filter((i) => i.verdict === v).length;
    if (n > 0) parts.push(l.contagem(v, n));
  }
  return parts.join(" · ");
}

export function buildDigestMessage(items: DigestItem[], contexto: ContextoDaPessoa = CONTEXTO_PADRAO): string {
  const l = mensagens(contexto.idioma).liquidacao;
  const saldo = items.reduce(
    (a, i) => a + profitForVerdict(i.bet.stake_amount, i.bet.potential_return, i.verdict), 0
  );
  const lines = items.map((i) => {
    const valor = i.verdict === "void"
      ? l.devolvida
      : signedMoney(profitForVerdict(i.bet.stake_amount, i.bet.potential_return, i.verdict), contexto);
    return `${EMOJI[i.verdict]} <b>${esc(i.bet.bet_description)}</b> · ${valor}`;
  });
  return [
    l.digestCabecalho({ n: items.length, contagem: digestCounts(items, contexto) }),
    "",
    ...lines,
    "",
    l.saldo({ valor: signedMoney(saldo, contexto) }),
    "",
    l.notaDoDigest,
  ].join("\n");
}

const truncate = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + "…" : s);

// Teclado: [↩️ <aposta>] por linha (até MAX_FIX_ROWS) + [Ver minha banca].
// Rajada maior que o teto → Corrigir vai pro site (nunca teclado quilométrico).
export function digestButtonRows(
  items: DigestItem[],
  betsUrl: string,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): unknown[][] {
  const l = mensagens(contexto.idioma).liquidacao;
  const rows: unknown[][] =
    items.length <= MAX_FIX_ROWS
      ? items.map((i) => [
          { text: `↩️ ${truncate(String(i.bet.bet_description ?? l.apostaSemNome), 28)}`, callback_data: `fix:${i.bet.bet_id}` },
        ])
      : [[{ text: l.botoes.corrigirPeloSite, url: betsUrl }]];
  rows.push([{ text: l.botoes.verBanca, url: betsUrl }]);
  return rows;
}
