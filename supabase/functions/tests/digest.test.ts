// Testes do digest de auto-liquidações (notify-settlement/digest.ts, Onda 5).
import { assert, assertEquals } from "./_assert.ts";
import {
  type DigestItem,
  buildDigestMessage,
  digestButtonRows,
  digestCounts,
  profitForVerdict,
} from "../notify-settlement/digest.ts";
import type { Candidate } from "../notify-settlement/verdict.ts";
import type { ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";

// O Intl põe espaço inseparável entre o símbolo e o número.
const plano = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const CO: ContextoDaPessoa = { idioma: "es", fuso: "America/Bogota", moeda: "COP" };

function bet(desc: string, stake: number, ret: number, id = "b1"): Candidate {
  return {
    bet_id: id, user_id: "u1", chat_id: "c1", user_name: null, bet_type: "single",
    sport: "Futebol", league: null, betting_market: null,
    match_description: null, bet_description: desc,
    odds: 2, stake_amount: stake, potential_return: ret, bet_date: "", match_date: null, reminder_count: 0,
  };
}
const item = (desc: string, stake: number, ret: number, verdict: DigestItem["verdict"], id = "b1"): DigestItem =>
  ({ bet: bet(desc, stake, ret, id), verdict });

// ── profitForVerdict (espelha o profitForBet do app) ──
Deno.test("profit: won = retorno - stake", () => assertEquals(profitForVerdict(50, 105, "won"), 55));
Deno.test("profit: lost = -stake", () => assertEquals(profitForVerdict(50, 105, "lost"), -50));
Deno.test("profit: void = 0 (devolvida)", () => assertEquals(profitForVerdict(50, 105, "void"), 0));
Deno.test("profit: half_won = metade do lucro", () => assertEquals(profitForVerdict(50, 105, "half_won"), 27.5));
Deno.test("profit: half_lost = -metade do stake", () => assertEquals(profitForVerdict(50, 105, "half_lost"), -25));

// ── contagem do cabeçalho ──
Deno.test("counts: 2 green · 1 red", () => {
  const items = [item("a", 10, 20, "won"), item("b", 10, 20, "won"), item("c", 10, 20, "lost")];
  assertEquals(digestCounts(items), "2 green · 1 red");
});
Deno.test("counts: inclui anulada/meio só quando existem", () => {
  const items = [item("a", 10, 20, "won"), item("b", 10, 20, "void"), item("c", 10, 20, "half_lost")];
  assertEquals(digestCounts(items), "1 green · 1 meio red · 1 anulada");
});

// ── mensagem ──
Deno.test("mensagem: cabeçalho, linhas, saldo assinado, rodapé Corrigir", () => {
  const items = [
    item("Vitória do Palmeiras", 50, 100, "won", "b1"),   // +50
    item("Mais de 1.5 gols", 20, 40, "won", "b2"),        // +20
    item("Flamengo ML", 30, 60, "lost", "b3"),            // -30
  ];
  const t = plano(buildDigestMessage(items));
  assert(t.includes("Fechei 3 apostas: 2 green · 1 red"), "cabeçalho");
  assert(t.includes("✅ <b>Vitória do Palmeiras</b> · +R$ 50,00"), "linha won");
  assert(t.includes("❌ <b>Flamengo ML</b> · −R$ 30,00"), "linha lost");
  assert(t.includes("Saldo: <b>+R$ 40,00</b>"), "saldo");
  assert(t.includes("Toca em Corrigir"), "rodapé");
});
Deno.test("mensagem: void mostra 'devolvida', saldo negativo com −", () => {
  const items = [item("A", 50, 100, "void", "b1"), item("B", 30, 60, "lost", "b2"), item("C", 10, 15, "lost", "b3")];
  const t = plano(buildDigestMessage(items));
  assert(t.includes("↔️ <b>A</b> · devolvida"), "void devolvida");
  assert(t.includes("Saldo: <b>−R$ 40,00</b>"), "saldo negativo");
});
Deno.test("mensagem: escapa HTML na descrição", () => {
  const t = buildDigestMessage([item("A <b>&", 10, 20, "won"), item("B", 10, 20, "won"), item("C", 10, 20, "won")]);
  assert(t.includes("A &lt;b&gt;&amp;"), "esc");
});

// ── teclado ──
Deno.test("teclado: 3 apostas → 3 linhas de Corrigir + banca", () => {
  const items = [item("A", 10, 20, "won", "x1"), item("B", 10, 20, "won", "x2"), item("C", 10, 20, "lost", "x3")];
  const rows = digestButtonRows(items, "https://site/bets") as any[];
  assertEquals(rows.length, 4);
  assertEquals(rows[0][0].callback_data, "fix:x1");
  assertEquals(rows[2][0].callback_data, "fix:x3");
  assertEquals(rows[3][0].text, "Ver minha banca");
});
Deno.test("teclado: 9 apostas → Corrigir vai pro site (2 linhas)", () => {
  const items = Array.from({ length: 9 }, (_, i) => item(`A${i}`, 10, 20, "won", `x${i}`));
  const rows = digestButtonRows(items, "https://site/bets") as any[];
  assertEquals(rows.length, 2);
  assertEquals(rows[0][0].text, "Corrigir pelo site");
});
Deno.test("teclado: descrição longa é truncada no botão", () => {
  const longa = "Uma descrição de aposta absurdamente comprida que não cabe";
  const rows = digestButtonRows([item(longa, 10, 20, "won"), item("B", 10, 20, "won"), item("C", 10, 20, "won")], "u") as any[];
  assert(rows[0][0].text.length <= 32, "truncado");
  assert(rows[0][0].text.includes("…"), "elipse");
});

// ── #626: o digest em espanhol, em peso ──
Deno.test("digest es: ganadas/perdidas no plural, peso sem centavos, glossário", () => {
  const items = [
    item("Gana Millonarios", 20000, 40000, "won", "b1"),
    item("Más de 2.5 goles", 10000, 18000, "won", "b2"),
    item("Nacional gana", 30000, 60000, "lost", "b3"),
    item("Hándicap -1", 10000, 20000, "void", "b4"),
  ];
  const t = plano(buildDigestMessage(items, CO));
  assert(t.includes("Cerré 4 apuestas: 2 ganadas · 1 perdida · 1 anulada"), t);
  assert(t.includes("✅ <b>Gana Millonarios</b> · +$ 20.000"), t);
  assert(t.includes("❌ <b>Nacional gana</b> · −$ 30.000"), t);
  assert(t.includes("↔️ <b>Hándicap -1</b> · devuelta"), t);
  assert(t.includes("Balance: <b>−$ 2.000</b> · bankroll actualizado"), t);
  assert(!/green|red|banca|R$/i.test(t.replace("bankroll", "")), "sem green/red/banca/real");
});
Deno.test("digest es: contagem singular e a medias", () => {
  const items = [item("a", 10, 20, "half_won"), item("b", 10, 20, "half_lost"), item("c", 10, 20, "half_lost")];
  assertEquals(digestCounts(items, CO), "1 ganada a medias · 2 perdidas a medias");
});
Deno.test("digest es: teclado em espanhol", () => {
  const items = Array.from({ length: 9 }, (_, i) => item(`A${i}`, 10, 20, "won", `x${i}`));
  const rows = digestButtonRows(items, "u", CO) as any[];
  assertEquals(rows[0][0].text, "Corregir en el sitio");
  assertEquals(rows[1][0].text, "Ver mi bankroll");
});
