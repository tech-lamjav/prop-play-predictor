// ============================================================
// textos.ts — as mensagens individuais da liquidação (código PURO)
// ============================================================
// #626. Saíram do index.ts (que lê Deno.env no topo e nunca teve teste) para
// falar o idioma e a moeda de cada pessoa. O digest mora em ./digest.ts.
// Testado em supabase/functions/tests/liquidacao.test.ts.
import { esc } from "../shared/format.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { noIdioma } from "../shared/link-no-idioma.ts";
import { horaLocal } from "../shared/relogio.ts";
import { money, type SettleStatus } from "./digest.ts";
import type { Candidate, FinishedMatch, Verdict } from "./verdict.ts";

export const BETS_URL = "https://www.smartbetting.app/bets";

// ── Janela de silêncio das genéricas ─────────────────────────
// O lembrete sem placar só sai entre 09:00 e 22:59 do relógio de QUEM RECEBE.
// A do jogo casado sai na hora do apito (quem apostou está assistindo).
export const QUIET_START = 9;
export const QUIET_END = 23;

export function janelaDasGenericasAberta(agora: Date, fuso: string): boolean {
  const h = horaLocal(agora, fuso);
  return h >= QUIET_START && h < QUIET_END;
}

// ── Mensagens ────────────────────────────────────────────────
function linhaDaAposta(bet: Candidate, contexto: ContextoDaPessoa): string {
  return mensagens(contexto.idioma).liquidacao.suaAposta({
    aposta: esc(bet.bet_description),
    valor: money(bet.stake_amount, contexto),
    odd: bet.odds,
    retorno: money(bet.potential_return, contexto),
  });
}

// placar final (com prorrogação se houve) como contexto; 90' decide o veredito
export function placarLine(m: FinishedMatch, contexto: ContextoDaPessoa = CONTEXTO_PADRAO): string {
  const l = mensagens(contexto.idioma).liquidacao;
  const sep = l.separadorDoPlacar;
  const wentExtra =
    m.ft_home != null &&
    (m.score_home !== m.ft_home || m.score_away !== m.ft_away);
  return l.placar({
    casa: esc(m.home_team),
    fora: esc(m.away_team),
    placar: `${m.score_home ?? "?"}${sep}${m.score_away ?? "?"}`,
    tempoNormal: wentExtra ? `${m.ft_home}${sep}${m.ft_away}` : null,
  });
}

export function buildMatchMessage(
  bet: Candidate,
  m: FinishedMatch,
  verdict: Verdict,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  const l = mensagens(contexto.idioma).liquidacao;
  const ask = verdict === "won"
    ? l.perguntaBateu
    : verdict === "lost"
    ? l.perguntaNaoBateu
    : l.perguntaComoFoi;
  return `${placarLine(m, contexto)}\n\n${linhaDaAposta(bet, contexto)}\n\n${ask}`;
}

export function buildGenericMessage(bet: Candidate, contexto: ContextoDaPessoa = CONTEXTO_PADRAO): string {
  return mensagens(contexto.idioma).liquidacao.generica({
    jogo: bet.match_description ? `<b>${esc(bet.match_description)}</b>\n` : "",
    aposta: linhaDaAposta(bet, contexto),
  });
}

/** O "fechei sua aposta" da auto-liquidação individual. */
export function buildAutoSettleMessage(
  bet: Candidate,
  m: FinishedMatch,
  verdict: SettleStatus,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  const l = mensagens(contexto.idioma).liquidacao;
  const profit = bet.potential_return - bet.stake_amount;
  const valorDoResultado: Record<SettleStatus, number> = {
    won: profit,
    lost: bet.stake_amount,
    void: bet.stake_amount,
    half_won: profit / 2,
    half_lost: bet.stake_amount / 2,
  };
  const copy = l.fechada[verdict];
  return [
    copy.cabecalho,
    placarLine(m, contexto),
    "",
    l.linhaDaFechada({
      aposta: esc(bet.bet_description),
      valor: money(bet.stake_amount, contexto),
      odd: bet.odds,
    }),
    copy.resultado({ valor: money(valorDoResultado[verdict], contexto) }),
    "",
    l.notaDaFechada,
  ].join("\n");
}

// ── Teclados ─────────────────────────────────────────────────
export function tecladoDoLembrete(betId: string, contexto: ContextoDaPessoa = CONTEXTO_PADRAO) {
  const b = mensagens(contexto.idioma).liquidacao.botoes;
  return {
    inline_keyboard: [
      [
        { text: b.green, callback_data: `settle:${betId}:won` },
        { text: b.red, callback_data: `settle:${betId}:lost` },
      ],
      [
        { text: b.outrasOpcoes, url: noIdioma(BETS_URL, contexto.idioma) },
        { text: b.pararLembretes, callback_data: `mute:${betId}` },
      ],
    ],
  };
}

export function tecladoDaFechada(betId: string, contexto: ContextoDaPessoa = CONTEXTO_PADRAO) {
  const b = mensagens(contexto.idioma).liquidacao.botoes;
  return {
    inline_keyboard: [[
      { text: b.corrigir, callback_data: `fix:${betId}` },
      { text: b.verBanca, url: noIdioma(BETS_URL, contexto.idioma) },
    ]],
  };
}
