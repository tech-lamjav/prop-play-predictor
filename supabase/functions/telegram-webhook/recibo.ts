// ============================================================
// recibo.ts — o texto dos recibos de registro (código PURO, sem env)
// ============================================================
// #625. Os recibos saíam montados dentro de telegram-api.ts e picks.ts, que
// importam config.ts (lê Deno.env no topo) — por isso nunca tiveram teste.
// Aqui ficam só as contas e o texto, no idioma e na moeda da pessoa.
// Testado em supabase/functions/tests/recibo.test.ts.
import { CONTEXTO_PADRAO, type ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts"
import { mensagens } from "../shared/mensagens/index.ts"
import { dinheiro, valorDeExemplo } from "../shared/formato-da-pessoa.ts"
import { noIdioma } from "../shared/link-no-idioma.ts"
import { BETS_DASHBOARD_URL } from "./keyboards.ts"

function escHtml(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

const centavos = (v: number) => Math.round(v * 100) / 100

type ApostaDoRecibo = {
  bet_type: string
  sport: string
  league?: string | null
  match_description: string
  bet_description: string
  odds: number
  stake_amount: number
  potential_return: number
}

/** O recibo do print/texto/áudio (Markdown do Telegram). */
function textoDoRecibo(
  bet: ApostaDoRecibo,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
  sequencia?: string | null,
): string {
  const r = mensagens(contexto.idioma).registro
  return r.recibo({
    tipo: r.tipo[bet.bet_type] ?? bet.bet_type,
    esporte: r.esporte(bet.sport),
    liga: bet.league,
    jogo: bet.match_description,
    aposta: bet.bet_description,
    odd: Number(bet.odds),
    valor: dinheiro(Number(bet.stake_amount), contexto),
    retorno: dinheiro(centavos(Number(bet.potential_return)), contexto),
    sequencia,
  })
}

/** O recibo da oportunidade registrada pelo botão (HTML). */
function textoDoReciboDaOportunidade(
  pick: { bet_description: string; match_description: string; odds: number | string },
  stake: number,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
  sequencia?: string | null,
): string {
  const odd = Number(pick.odds)
  return mensagens(contexto.idioma).registro.reciboDaOportunidade({
    aposta: escHtml(pick.bet_description),
    jogo: escHtml(pick.match_description),
    valor: dinheiro(stake, contexto),
    odd,
    retorno: dinheiro(centavos(stake * odd), contexto),
    sequencia,
    url: noIdioma(BETS_DASHBOARD_URL, contexto.idioma),
  })
}

/** O valor de exemplo SÓ com os dígitos ("50", "20.000"): é o que a pessoa digita. */
function numeroDeExemplo(contexto: ContextoDaPessoa = CONTEXTO_PADRAO): string {
  return valorDeExemplo(contexto).replace(/[^\d.,]/g, "").replace(/^[.,]+|[.,]+$/g, "")
}

/**
 * O teto de um valor digitado, na moeda da pessoa. O de sempre era 1 milhão de
 * reais; em peso colombiano isso dá uns R$ 1.300 — uma aposta comum seria
 * recusada. A régua é o valor de exemplo: 1 milhão de vezes "50 reais"/50.
 */
function tetoDoValor(contexto: ContextoDaPessoa = CONTEXTO_PADRAO): number {
  const exemplo = Number(numeroDeExemplo(contexto).replace(/[.,]/g, "")) || 50
  return 1_000_000 * Math.max(1, exemplo / 50)
}

export { escHtml, numeroDeExemplo, tetoDoValor, textoDoRecibo, textoDoReciboDaOportunidade }
export type { ApostaDoRecibo }

/**
 * O recibo da liquidação pelo botão (Green/Red do lembrete), que reescreve a
 * mensagem. #626: no idioma e na moeda da pessoa.
 */
function textoDaLiquidacao(
  bet: { bet_description?: string | null; match_description?: string | null; stake_amount?: number | null; potential_return?: number | null },
  status: string,
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  const l = mensagens(contexto.idioma).liquidacao
  const url = noIdioma(BETS_DASHBOARD_URL, contexto.idioma)
  const jogo = bet.match_description ? `\n${escHtml(bet.match_description)}` : ""
  const base = `<b>${escHtml(bet.bet_description)}</b>${jogo}`
  if (status === "won") {
    const lucro = (bet.potential_return ?? 0) - (bet.stake_amount ?? 0)
    return l.registradaGanha({ base, valor: dinheiro(centavos(lucro), contexto), url })
  }
  if (status === "lost") {
    return l.registradaPerdida({ base, valor: dinheiro(centavos(bet.stake_amount ?? 0), contexto), url })
  }
  return l.registradaComo({ base, status: escHtml(l.nomeDoStatus(status)) })
}

/** A base (aposta + jogo, escapados) da mensagem reescrita pelo Corrigir. */
function baseDaAposta(bet: { bet_description?: string | null; match_description?: string | null }): string {
  return `<b>${escHtml(bet.bet_description)}</b>${bet.match_description ? `\n${escHtml(bet.match_description)}` : ""}`
}

export { baseDaAposta, textoDaLiquidacao }
