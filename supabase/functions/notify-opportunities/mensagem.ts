// ============================================================
// mensagem.ts — o resumo diário por grupo de idioma e fuso (código PURO)
// ============================================================
// #628. Saiu do index.ts (que lê Deno.env no topo e nunca teve teste). O
// diário passou a sair às 10h de cada relógio, então "os jogos de hoje" são os
// do dia LOCAL do grupo, e o texto é montado uma vez por grupo; por pessoa
// entram só os links rastreados.
// Testado em supabase/functions/tests/diario.test.ts.
import { esc } from "../shared/format.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa, type Idioma } from "../shared/contexto-da-pessoa.ts";
import { ehFaixaPublicavel } from "../shared/faixa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { diaLocal } from "../shared/relogio.ts";
import { faixaNoIdioma, rotuloDoPalpite } from "../shared/rotulo-do-palpite.ts";

export const MAX_PICKS = 3; // top N do dia

export interface LinhaDoPainel {
  fixture_id: number;
  home_team_name: string;
  away_team_name: string;
  competition: string;
  kickoff_utc: string;
  status_short: string;
  market: string;
  outcome: string;
  line_value: number | null;
  best_odd: number;
  score: number;
  faixa: string;
  janela_usada: string | null;
  edge: number | null;
  prob_justa_fechamento: number | null;
  evidencias: string[] | null;
  premissas_sem_dado: number | null;
}

// kickoff_utc vem "YYYY-MM-DD HH:MM:SS" (UTC, sem timezone)
export const kickoffDate = (s: string) =>
  new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");

/**
 * Os picks do dia LOCAL de um fuso: jogos ainda não iniciados, que começam no
 * mesmo dia civil do fuso, na faixa publicável, os de maior Score primeiro.
 */
export function picksDoDia<T extends LinhaDoPainel>(linhas: readonly T[], agora: Date, fuso: string): T[] {
  const hoje = diaLocal(agora, fuso);
  return linhas
    .filter((r) => {
      const k = kickoffDate(r.kickoff_utc);
      return k.getTime() > agora.getTime() && diaLocal(k, fuso) === hoje && ehFaixaPublicavel(r.faixa);
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PICKS);
}

function horaMin(d: Date, fuso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/** O texto do diário para um grupo, esperando os links do jogo de cada pick. */
export function moldeDoDiario(
  picks: readonly LinhaDoPainel[],
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): (urlDoJogo: (fixtureId: number) => string) => string {
  const m = mensagens(contexto.idioma);
  const blocos = picks.map((p) => {
    // A evidência vem do banco em português: em espanhol ela sai (#627).
    const evidencia = contexto.idioma === "pt" && p.evidencias?.length
      ? `\n✓ ${esc(p.evidencias[0])}`
      : "";
    return {
      fixtureId: p.fixture_id,
      jogo: `<b>${esc(p.home_team_name)} × ${esc(p.away_team_name)}</b>`,
      resto: ` · ${horaMin(kickoffDate(p.kickoff_utc), contexto.fuso, m.alerta.localeDasDatas)}\n${
        m.alerta.linhaDoPalpite({
          palpite: esc(rotuloDoPalpite(p, contexto.idioma)),
          odd: p.best_odd,
          score: p.score,
          faixa: esc(faixaNoIdioma(p.faixa, contexto.idioma)),
        })
      }${evidencia}`,
    };
  });
  return (urlDoJogo) => {
    const lines = [m.diario.titulo({ n: picks.length }), ""];
    for (const b of blocos) {
      lines.push(`<a href="${urlDoJogo(b.fixtureId)}">${b.jogo}</a>${b.resto}`, "");
    }
    lines.push(m.diario.rodape);
    return lines.join("\n");
  };
}

/** Botão "Registrar" por pick (item 15), no idioma do grupo. */
export function botoesDoDiario(
  picks: readonly LinhaDoPainel[],
  pickIdByFixture: ReadonlyMap<number, string>,
  idioma: Idioma = "pt",
): unknown[][] {
  const a = mensagens(idioma).alerta;
  const rows: unknown[][] = [];
  for (const p of picks) {
    const id = pickIdByFixture.get(p.fixture_id);
    if (!id) continue;
    const label = rotuloDoPalpite(p, idioma);
    rows.push([{
      text: a.botaoRegistrar({ palpite: label.length > 34 ? label.slice(0, 33) + "…" : label }),
      callback_data: `regbet:${id}`,
    }]);
  }
  return rows;
}

// CTA do site com destino inteligente: 1 pick → tela daquele jogo; 2+ → board.
// Copy promete o "porquê" (a DM traz só 1 evidência; o site tem o raio-x completo).
export function ctaDoDiario(
  picks: readonly LinhaDoPainel[],
  idioma: Idioma = "pt",
): { label: string; dest: string } {
  const d = mensagens(idioma).diario;
  if (picks.length === 1) return { label: d.ctaUma, dest: `jogo-${picks[0].fixture_id}` };
  return { label: d.ctaVarias, dest: "board" };
}
