// ============================================================================
// shared/rotulo-do-palpite.ts — o palpite do painel escrito para gente
// ============================================================================
// #627. Nasceu como `publishedPickLabel` dentro do alerta de publicação, só em
// português. Mudou para cá porque agora tem dois leitores: o alerta (que
// escreve no idioma de cada grupo) e o registro pelo botão no webhook (que
// grava a aposta no idioma de quem tocou).
//
// ⚠️ O RÓTULO GRAVADO PRECISA SER LIQUIDÁVEL nos dois idiomas. O veredito
// (notify-settlement/verdict.ts) entende "Mais de 2,5 gols" e "Más de 2.5
// goles", "Ambas marcam: Não" e "Ambos equipos marcan: No", e o mercado
// canônico (`mercadoDoPainel`) é o mesmo nos dois. Mexeu num rótulo, rode
// tests/rotulo-do-palpite.test.ts — ele liquida cada rótulo de verdade.
//
// Cotação e linha: vírgula em português (como sempre foi), PONTO em espanhol
// (glossário: a linha segue o setor, e o setor hispano escreve "Más 2.5").
// ============================================================================

import { IDIOMA_PADRAO, type Idioma } from "./contexto-da-pessoa.ts";

export interface PalpiteDoPainel {
  market: string;
  outcome: string;
  line_value: number | null;
  home_team_name: string;
  away_team_name: string;
}

function linha(valor: number, idioma: Idioma): string {
  const s = String(valor);
  return idioma === "pt" ? s.replace(".", ",") : s;
}

function linhaComSinal(valor: number, idioma: Idioma): string {
  const sinal = valor > 0 ? "+" : valor < 0 ? "−" : "";
  return `${sinal}${linha(Math.abs(valor), idioma)}`;
}

function time(outcome: string, p: PalpiteDoPainel, empate: string): string {
  if (outcome === "Home") return p.home_team_name;
  if (outcome === "Away") return p.away_team_name;
  if (outcome === "Draw") return empate;
  return outcome;
}

export function rotuloDoPalpite(p: PalpiteDoPainel, idioma: Idioma = IDIOMA_PADRAO): string {
  const es = idioma === "es";
  if (p.market === "goals_over_under") {
    const l = p.line_value == null ? "" : linha(p.line_value, idioma);
    if (es) return p.outcome === "Over" ? `Más de ${l} goles` : `Menos de ${l} goles`;
    return p.outcome === "Over" ? `Mais de ${l} gols` : `Menos de ${l} gols`;
  }
  if (p.market === "asian_handicap") {
    const equipe = p.outcome === "Home" ? p.home_team_name : p.away_team_name;
    const l = p.line_value == null
      ? null
      : (p.outcome === "Away" ? -p.line_value : p.line_value);
    return l == null ? equipe : `${equipe} ${linhaComSinal(l, idioma)}`;
  }
  if (p.market === "btts") {
    if (es) return p.outcome === "Yes" ? "Ambos equipos marcan: Sí" : "Ambos equipos marcan: No";
    return p.outcome === "Yes" ? "Ambos marcam: Sim" : "Ambos marcam: Não";
  }
  if (p.market === "double_chance") {
    if (es) {
      return p.outcome === "1X" ? `${p.home_team_name} o empate` : `Empate o ${p.away_team_name}`;
    }
    return p.outcome === "1X" ? `${p.home_team_name} ou empate` : `Empate ou ${p.away_team_name}`;
  }
  if (p.market === "match_winner") {
    if (es) return p.outcome === "Draw" ? "Empate" : `Gana ${time(p.outcome, p, "Empate")}`;
    return `Vitória: ${time(p.outcome, p, "Empate")}`;
  }
  return time(p.outcome, p, "Empate");
}

/**
 * O mercado gravado na aposta registrada pelo botão. É o nome CANÔNICO, em
 * português, em qualquer idioma: é por ele que a liquidação e o site agrupam.
 */
export function mercadoDoPainel(market: string): string {
  if (market === "match_winner") return "Money Line";
  if (market === "goals_over_under") return "Over/Under";
  if (market === "asian_handicap") return "Handicap";
  if (market === "btts") return "Ambas marcam";
  if (market === "double_chance") return "Dupla chance";
  return market;
}

/**
 * A descrição de um pick registrado pelo botão, no idioma de quem registra.
 *
 * O pick é gravado UMA vez, em português (é a chave de identidade dele). Quando
 * o pick traz o mercado estruturado, o rótulo é refeito no idioma da pessoa; sem
 * ele, a descrição gravada é a única que existe e vai como está.
 */
export function descricaoDoPick(
  pick: {
    bet_description: string;
    match_description?: string | null;
    market?: string | null;
    outcome?: string | null;
    line_value?: number | null;
  },
  idioma: Idioma,
): string {
  if (idioma === IDIOMA_PADRAO || !pick.market || !pick.outcome) return pick.bet_description;
  const [casa, fora] = String(pick.match_description ?? "").split(" × ");
  if (!casa || !fora) return pick.bet_description;
  return rotuloDoPalpite({
    market: pick.market,
    outcome: pick.outcome,
    line_value: pick.line_value == null ? null : Number(pick.line_value),
    home_team_name: casa,
    away_team_name: fora,
  }, idioma);
}

/**
 * O nome de mercado GRAVADO (canônico, em português) lido em espanhol. Serve
 * ao "melhor mercado" do resumo semanal (#629). Fora da lista, vai como está.
 */
const MERCADO_EM_ESPANHOL: Readonly<Record<string, string>> = {
  "money line": "Money Line",
  "over/under": "Más/Menos",
  "handicap": "Hándicap",
  "ambas marcam": "Ambos equipos marcan",
  "dupla chance": "Doble oportunidad",
  "multipla": "Combinada",
};

export function mercadoNoIdioma(mercado: string, idioma: Idioma): string {
  if (idioma !== "es") return mercado;
  const chave = mercado.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return MERCADO_EM_ESPANHOL[chave] ?? mercado;
}

/** A faixa do Score, que o banco devolve em português, no idioma de quem lê. */
const FAIXA_EM_ESPANHOL: Readonly<Record<string, string>> = {
  alta: "Alta",
  media: "Media",
  baixa: "Baja",
};

export function faixaNoIdioma(faixa: string, idioma: Idioma): string {
  if (idioma !== "es") return faixa;
  const chave = faixa.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return FAIXA_EM_ESPANHOL[chave] ?? faixa;
}
