// ============================================================
// message.ts — o texto do alerta de publicação (código PURO)
// ============================================================
// #627: o alerta fala o idioma e o relógio de cada grupo de assinantes. O
// texto é montado UMA vez por grupo (idioma + fuso) com `moldeDoAlerta`; o
// que varia por pessoa são só os links rastreados, que entram no fim.
// Testado em supabase/functions/tests/published-opportunities-message.test.ts.
import { esc } from "../shared/format.ts";
import { CONTEXTO_PADRAO, type ContextoDaPessoa, type Idioma } from "../shared/contexto-da-pessoa.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { faixaNoIdioma, rotuloDoPalpite } from "../shared/rotulo-do-palpite.ts";
import { diaLocal, diaSeguinte } from "../shared/relogio.ts";

export interface PublishedMessageOpportunity {
  alert_id: string;
  fixture_id: number;
  home_team_name: string;
  away_team_name: string;
  competition: string | null;
  kickoff_utc: string;
  market: string;
  outcome: string;
  line_value: number | null;
  best_odd: number;
  score: number;
  faixa: string;
  evidencias: string[] | null;
}

const PAINEL = "https://www.smartbetting.app/futebol/oportunidades";

function kickoffDate(value: string): Date {
  return new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
}

function horaMin(d: Date, fuso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/** "Sáb 06/09", o mesmo formato da régua de datas do painel. */
function diaDaSemana(d: Date, fuso: string, locale: string): string {
  const semana = new Intl.DateTimeFormat(locale, { timeZone: fuso, weekday: "short" })
    .format(d).replace(".", "");
  // dd/mm montado à mão: o Intl em espanhol escreve "29/8", e a régua do
  // painel é "29/08" nos dois idiomas.
  const [, mes, diaDoMes] = diaLocal(d, fuso).split("-");
  const dia = `${diaDoMes}/${mes}`;
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)} ${dia}`;
}

/**
 * Quando o jogo começa, do jeito que se fala, no relógio de quem lê.
 *
 * Só a hora não respondia a pergunta que a pessoa faz ao receber o alerta:
 * "isso é daqui a pouco ou é outro dia?". O lote é publicado sem hora fixa e
 * mistura jogos de hoje com jogos de dois dias à frente.
 *
 * "Amanhã" é o dia civil seguinte NO FUSO, por calendário — e não somar 24h ao
 * relógio, que erra no dia em que um país troca de horário.
 */
export function quandoLocal(
  kickoffUtc: string,
  agora: Date,
  contexto: Pick<ContextoDaPessoa, "fuso" | "idioma"> = CONTEXTO_PADRAO,
): string {
  const a = mensagens(contexto.idioma).alerta;
  const kickoff = kickoffDate(kickoffUtc);
  const hora = horaMin(kickoff, contexto.fuso, a.localeDasDatas);
  const dia = diaLocal(kickoff, contexto.fuso);
  const hoje = diaLocal(agora, contexto.fuso);
  if (dia === hoje) return `${a.hoje} ${hora}`;
  if (dia === diaSeguinte(hoje)) return `${a.amanha} ${hora}`;
  return `${diaDaSemana(kickoff, contexto.fuso, a.localeDasDatas)} ${hora}`;
}

/** O de sempre: Brasília, em português. */
export function brtQuando(kickoffUtc: string, agora: Date): string {
  return quandoLocal(kickoffUtc, agora, CONTEXTO_PADRAO);
}

/** O palpite em português (o rótulo gravado no pick). */
export function publishedPickLabel(
  row: Pick<
    PublishedMessageOpportunity,
    "market" | "outcome" | "line_value" | "home_team_name" | "away_team_name"
  >,
  idioma: Idioma = "pt",
): string {
  return rotuloDoPalpite(row, idioma);
}

/** As três de maior Score, que ganham detalhe. A ordem é a do texto e a dos botões. */
export function oportunidadesDetalhadas(
  opportunities: readonly PublishedMessageOpportunity[],
): PublishedMessageOpportunity[] {
  return [...opportunities].sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * O texto do alerta para um grupo (idioma + fuso), esperando só os links.
 *
 * Os links são por pessoa (rastreados), então ficam de fora do molde; o resto
 * — hora local, palpite, faixa — é igual para o grupo inteiro e é calculado
 * aqui uma vez.
 */
export function moldeDoAlerta(
  opportunities: PublishedMessageOpportunity[],
  agora: Date = new Date(),
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): (opportunityUrls: ReadonlyMap<string, string>) => string {
  const a = mensagens(contexto.idioma).alerta;
  const detailed = oportunidadesDetalhadas(opportunities);
  const blocos = detailed.map((o) => {
    // A evidência vem do banco em português. Em espanhol ela sai da mensagem:
    // uma linha em outro idioma no meio do texto é pior do que nenhuma.
    const evidence = contexto.idioma === "pt" && o.evidencias?.[0]
      ? `\n✓ ${esc(o.evidencias[0])}`
      : "";
    return {
      alertId: o.alert_id,
      jogo: `<b>${esc(o.home_team_name)} × ${esc(o.away_team_name)}</b>`,
      resto: ` · ${quandoLocal(o.kickoff_utc, agora, contexto)}\n${
        a.linhaDoPalpite({
          palpite: esc(rotuloDoPalpite(o, contexto.idioma)),
          odd: o.best_odd,
          score: o.score,
          faixa: esc(faixaNoIdioma(o.faixa, contexto.idioma)),
        })
      }${evidence}`,
    };
  });
  const extra = opportunities.length - detailed.length;

  return (opportunityUrls) => {
    const lines = [a.titulo({ total: opportunities.length }), ""];
    for (const b of blocos) {
      const url = opportunityUrls.get(b.alertId) ?? PAINEL;
      lines.push(`<a href="${url}">${b.jogo}</a>${b.resto}`, "");
    }
    if (extra > 0) lines.push(a.maisNoPainel({ n: extra }), "");
    lines.push(a.aviso);
    return lines.join("\n");
  };
}

export function publishedMessageText(
  opportunities: PublishedMessageOpportunity[],
  opportunityUrls: ReadonlyMap<string, string>,
  agora: Date = new Date(),
  contexto: ContextoDaPessoa = CONTEXTO_PADRAO,
): string {
  return moldeDoAlerta(opportunities, agora, contexto)(opportunityUrls);
}

/** Os botões "Registrar" das oportunidades detalhadas, no idioma do grupo. */
export function botoesDeRegistrar(
  opportunities: readonly PublishedMessageOpportunity[],
  pickByAlertId: ReadonlyMap<string, string>,
  idioma: Idioma = "pt",
): unknown[][] {
  const a = mensagens(idioma).alerta;
  return oportunidadesDetalhadas(opportunities).flatMap((o) => {
    const pickId = pickByAlertId.get(o.alert_id);
    if (!pickId) return [];
    const label = rotuloDoPalpite(o, idioma);
    return [[{
      text: a.botaoRegistrar({ palpite: label.length > 34 ? `${label.slice(0, 33)}…` : label }),
      callback_data: `regpub:${pickId}`,
    }]];
  });
}
