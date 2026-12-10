// Testes das mensagens individuais da liquidação nos dois idiomas
// (notify-settlement/textos.ts e o recibo do botão em telegram-webhook/recibo.ts, #626).
import { assert, assertEquals } from "./_assert.ts";
import {
  buildAutoSettleMessage,
  buildGenericMessage,
  buildMatchMessage,
  janelaDasGenericasAberta,
  tecladoDaFechada,
  tecladoDoLembrete,
} from "../notify-settlement/textos.ts";
import { textoDaLiquidacao } from "../telegram-webhook/recibo.ts";
import { tecladoSoDeLiquidar } from "../telegram-webhook/keyboards.ts";
import type { Candidate, FinishedMatch } from "../notify-settlement/verdict.ts";
import type { ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";

const plano = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const CO: ContextoDaPessoa = { idioma: "es", fuso: "America/Bogota", moeda: "COP" };

const bet: Candidate = {
  bet_id: "b1", user_id: "u1", chat_id: "c1", user_name: null, bet_type: "single",
  sport: "Futebol", league: null, betting_market: "Over/Under",
  match_description: "Millonarios vs Nacional", bet_description: "Más de 2.5 goles",
  odds: 1.9, stake_amount: 20000, potential_return: 38000, bet_date: "", match_date: null, reminder_count: 0,
};
const jogo: FinishedMatch = {
  source: "fixtures", id: "fixtures 1", home_team: "Millonarios", away_team: "Nacional",
  home_names: [], away_names: [], ft_home: 1, ft_away: 1, score_home: 2, score_away: 1, kickoff: 0,
};

// ── Janela de silêncio no relógio de quem recebe ──
Deno.test("janela: 10h em São Paulo é 8h em Bogotá — o colombiano ainda dorme", () => {
  const t = new Date("2026-12-10T13:00:00Z");
  assertEquals(janelaDasGenericasAberta(t, "America/Sao_Paulo"), true);
  assertEquals(janelaDasGenericasAberta(t, "America/Bogota"), false);
});
Deno.test("janela: 23h30 em São Paulo é 21h30 em Bogotá — o colombiano ainda recebe", () => {
  const t = new Date("2026-12-11T02:30:00Z");
  assertEquals(janelaDasGenericasAberta(t, "America/Sao_Paulo"), false);
  assertEquals(janelaDasGenericasAberta(t, "America/Bogota"), true);
});
Deno.test("janela: bordas 09:00 aberta e 23:00 fechada (Bogotá)", () => {
  assertEquals(janelaDasGenericasAberta(new Date("2026-12-10T14:00:00Z"), "America/Bogota"), true);
  assertEquals(janelaDasGenericasAberta(new Date("2026-12-10T13:59:00Z"), "America/Bogota"), false);
  assertEquals(janelaDasGenericasAberta(new Date("2026-12-11T04:00:00Z"), "America/Bogota"), false);
});

// ── "Como foi?" com placar ──
Deno.test("pergunta com placar pt: igual à de sempre", () => {
  const t = plano(buildMatchMessage({ ...bet, stake_amount: 50, potential_return: 95 }, jogo, "won"));
  assert(t.includes("🏁 Millonarios <b>2×1</b> Nacional — encerrado <i>(1×1 no tempo normal)</i>"), t);
  assert(t.includes("R$ 50,00 · odd 1.9 · retorno R$ 95,00"), t);
  assert(t.includes("Pelo placar, essa <b>bateu</b>"));
});
Deno.test("pergunta com placar es: placar com hífen, peso, cuota com ponto", () => {
  const t = plano(buildMatchMessage(bet, jogo, "lost", CO));
  assert(t.includes("🏁 Millonarios <b>2-1</b> Nacional: final <i>(1-1 en los 90 minutos)</i>"), t);
  assert(t.includes("Tu apuesta: <b>Más de 2.5 goles</b>"));
  assert(t.includes("$ 20.000 · cuota 1.9 · retorno $ 38.000"), t);
  assert(t.includes("esta <b>no salió</b>"));
  assertEquals(plano(buildMatchMessage(bet, jogo, null, CO)).endsWith("¿Y? ¿Cómo te fue?"), true);
});

// ── Genérica ──
Deno.test("genérica nos dois idiomas", () => {
  assert(buildGenericMessage(bet).startsWith("⏱️ Seu jogo já deve ter terminado"));
  const es = plano(buildGenericMessage(bet, CO));
  assert(es.startsWith("⏱️ Tu partido ya debería haber terminado:\n\n<b>Millonarios vs Nacional</b>\n"), es);
  assert(es.endsWith("¿Cómo te fue?"));
});

// ── Auto-liquidação ──
Deno.test("fechada es: ganada, sem green, lucro em peso", () => {
  const t = plano(buildAutoSettleMessage(bet, jogo, "won", CO));
  assert(t.startsWith("✅ <b>Cerré tu apuesta: ¡ganada!</b>"), t);
  assert(t.includes("Ganancia: <b>+$ 18.000</b> · bankroll actualizado"), t);
  assert(t.includes("<b>Más de 2.5 goles</b> · $ 20.000 · cuota 1.9"), t);
  assert(!/green|red\b/i.test(t), "glossário: sem green/red");
});
Deno.test("fechada es: meia perdida e anulada", () => {
  assert(plano(buildAutoSettleMessage(bet, jogo, "half_lost", CO)).includes("Pérdida: <b>−$ 10.000</b>"));
  assert(plano(buildAutoSettleMessage(bet, jogo, "void", CO)).includes("monto devuelto <b>$ 20.000</b>"));
});
Deno.test("fechada pt: igual à de sempre", () => {
  const t = plano(buildAutoSettleMessage({ ...bet, stake_amount: 50, potential_return: 95 }, jogo, "won"));
  assert(t.startsWith("✅ <b>Fechei sua aposta: green!</b>"));
  assert(t.includes("Lucro: <b>+R$ 45,00</b>"), t);
});

// ── Teclados ──
Deno.test("teclados es: sem emoji em ganada/perdida, links em espanhol", () => {
  const l = tecladoDoLembrete("b1", CO).inline_keyboard;
  assertEquals(l[0].map((b) => b.text), ["Ganada", "Perdida"]);
  assertEquals((l[1][0] as { url: string }).url, "https://www.smartbetting.app/bets?idioma=es");
  assertEquals((l[1][1] as { callback_data: string }).callback_data, "mute:b1");
  const f = tecladoDaFechada("b1", CO).inline_keyboard[0];
  assertEquals(f.map((b) => b.text), ["↩️ Corregir", "Ver mi bankroll"]);
  assertEquals(tecladoDoLembrete("b1").inline_keyboard[0][0].text, "✅ Green");
  assertEquals(tecladoSoDeLiquidar("b1", "es").inline_keyboard[1][0].text, "Otras opciones ↗");
});

// ── Recibo da liquidação pelo botão ──
Deno.test("liquidada pelo botão: es em peso, pt como antes", () => {
  const b = { bet_description: "Gana <Millos>", match_description: "Millonarios vs Nacional", stake_amount: 20000, potential_return: 38000 };
  const es = plano(textoDaLiquidacao(b, "won", CO));
  assert(es.startsWith("✅ <b>¡Ganada registrada!</b>"));
  assert(es.includes("<b>Gana &lt;Millos&gt;</b>\nMillonarios vs Nacional"));
  assert(es.includes("Ganancia: +$ 18.000"), es);
  assert(es.includes("bets?idioma=es"));
  assert(plano(textoDaLiquidacao(b, "lost", CO)).includes("Pérdida: −$ 20.000"));
  assert(textoDaLiquidacao(b, "half_won", CO).includes("Registrada como <b>ganada a medias</b>"));
  const pt = plano(textoDaLiquidacao({ ...b, stake_amount: 50, potential_return: 95 }, "won"));
  assert(pt.includes("Lucro: +R$ 45,00") && pt.includes("✅ <b>Green registrado!</b>"), pt);
});
