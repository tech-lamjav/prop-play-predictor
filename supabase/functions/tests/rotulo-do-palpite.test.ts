// O rótulo do palpite nos dois idiomas, e a prova de que ele LIQUIDA
// (shared/rotulo-do-palpite.ts + notify-settlement/verdict.ts, #627).
import { assertEquals } from "./_assert.ts";
import {
  descricaoDoPick,
  faixaNoIdioma,
  mercadoDoPainel,
  type PalpiteDoPainel,
  rotuloDoPalpite,
} from "../shared/rotulo-do-palpite.ts";
import { type Candidate, computeVerdict, type FinishedMatch, teamNames } from "../notify-settlement/verdict.ts";

const base = { home_team_name: "Millonarios", away_team_name: "Nacional" };
const p = (market: string, outcome: string, line_value: number | null = null): PalpiteDoPainel =>
  ({ ...base, market, outcome, line_value });

Deno.test("rótulo pt: o de sempre", () => {
  assertEquals(rotuloDoPalpite(p("goals_over_under", "Over", 2.5)), "Mais de 2,5 gols");
  assertEquals(rotuloDoPalpite(p("asian_handicap", "Away", 0.5)), "Nacional −0,5");
  assertEquals(rotuloDoPalpite(p("btts", "No")), "Ambos marcam: Não");
  assertEquals(rotuloDoPalpite(p("double_chance", "1X")), "Millonarios ou empate");
  assertEquals(rotuloDoPalpite(p("match_winner", "Home")), "Vitória: Millonarios");
});

Deno.test("rótulo es: glossário e linha com ponto", () => {
  assertEquals(rotuloDoPalpite(p("goals_over_under", "Under", 2.5), "es"), "Menos de 2.5 goles");
  assertEquals(rotuloDoPalpite(p("asian_handicap", "Home", -1.25), "es"), "Millonarios −1.25");
  assertEquals(rotuloDoPalpite(p("btts", "Yes"), "es"), "Ambos equipos marcan: Sí");
  assertEquals(rotuloDoPalpite(p("double_chance", "X2"), "es"), "Empate o Nacional");
  assertEquals(rotuloDoPalpite(p("match_winner", "Away"), "es"), "Gana Nacional");
  assertEquals(rotuloDoPalpite(p("match_winner", "Draw"), "es"), "Empate");
});

// A aposta registrada pelo botão em espanhol precisa fechar sozinha como a em
// português: mesmo mercado gravado, rótulo que o veredito entende.
const jogo: FinishedMatch = {
  source: "fixtures", id: "fixtures 9", home_team: "Millonarios", away_team: "Nacional",
  home_names: teamNames("Millonarios", "MIL"), away_names: teamNames("Nacional", "NAC"),
  ft_home: 2, ft_away: 1, score_home: 2, score_away: 1, kickoff: 0,
};
function liquida(palpite: PalpiteDoPainel, idioma: "pt" | "es") {
  const bet: Candidate = {
    bet_id: "b", user_id: "u", chat_id: "c", user_name: null, bet_type: "single",
    sport: "Futebol", league: null, betting_market: mercadoDoPainel(palpite.market),
    match_description: "Millonarios × Nacional", bet_description: rotuloDoPalpite(palpite, idioma),
    odds: 2, stake_amount: 10, potential_return: 20, bet_date: "", match_date: null, reminder_count: 0,
  };
  return computeVerdict(bet, jogo);
}

Deno.test("liquidável: o mesmo veredito nos dois idiomas (placar 2×1)", () => {
  const casos: Array<[PalpiteDoPainel, string]> = [
    [p("goals_over_under", "Over", 2.5), "won"],
    [p("goals_over_under", "Under", 2.5), "lost"],
    [p("btts", "Yes"), "won"],
    [p("btts", "No"), "lost"],
    [p("match_winner", "Home"), "won"],
    [p("match_winner", "Away"), "lost"],
    [p("match_winner", "Draw"), "lost"],
    [p("asian_handicap", "Home", -0.5), "won"],
    [p("asian_handicap", "Away", -0.5), "lost"],
  ];
  for (const [palpite, esperado] of casos) {
    const rotulo = `${palpite.market}/${palpite.outcome}`;
    assertEquals(liquida(palpite, "pt"), esperado, `pt ${rotulo}`);
    assertEquals(liquida(palpite, "es"), esperado, `es ${rotulo}`);
  }
});

Deno.test("descrição do pick: refeita no idioma quando há mercado estruturado", () => {
  const pick = {
    bet_description: "Mais de 2,5 gols", match_description: "Millonarios × Nacional",
    market: "goals_over_under", outcome: "Over", line_value: 2.5,
  };
  assertEquals(descricaoDoPick(pick, "pt"), "Mais de 2,5 gols");
  assertEquals(descricaoDoPick(pick, "es"), "Más de 2.5 goles");
  assertEquals(descricaoDoPick({ bet_description: "Texto livre" }, "es"), "Texto livre", "sem mercado, vai como está");
});

Deno.test("faixa: dicionário da lista fechada", () => {
  assertEquals(faixaNoIdioma("Média", "es"), "Media");
  assertEquals(faixaNoIdioma("Baixa", "es"), "Baja");
  assertEquals(faixaNoIdioma("Alta", "es"), "Alta");
  assertEquals(faixaNoIdioma("Média", "pt"), "Média");
  assertEquals(faixaNoIdioma("Outra", "es"), "Outra", "fora da lista não inventa");
});
