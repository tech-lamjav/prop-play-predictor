// O resumo diário por grupo de idioma e fuso (notify-opportunities/mensagem.ts, #628).
import { assert, assertEquals } from "./_assert.ts";
import {
  botoesDoDiario,
  ctaDoDiario,
  type LinhaDoPainel,
  moldeDoDiario,
  picksDoDia,
} from "../notify-opportunities/mensagem.ts";
import type { ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";

const CO: ContextoDaPessoa = { idioma: "es", fuso: "America/Bogota", moeda: "COP" };

const linha = (fixture_id: number, kickoff_utc: string, score: number, faixa = "Alta"): LinhaDoPainel => ({
  fixture_id, home_team_name: `Casa ${fixture_id}`, away_team_name: `Fora ${fixture_id}`,
  competition: "Liga", kickoff_utc, status_short: "NS", market: "goals_over_under", outcome: "Over",
  line_value: 2.5, best_odd: 1.9, score, faixa, janela_usada: "t24h", edge: 0.05,
  prob_justa_fechamento: 0.55, evidencias: ["Os dois times marcam muito"], premissas_sem_dado: 0,
});

Deno.test("picks do dia: o dia é o do fuso do grupo", () => {
  const agora = new Date("2026-12-10T15:00:00Z"); // 12h em SP, 10h em Bogotá
  const linhas = [
    linha(1, "2026-12-10 20:00:00", 60),          // dia 10 nos dois
    linha(2, "2026-12-11 04:00:00", 70),          // 01h do dia 11 em SP, 23h do dia 10 em Bogotá
    linha(3, "2026-12-10 14:00:00", 80),          // já começou
    linha(4, "2026-12-10 21:00:00", 90, "Baixa"), // faixa fora
  ];
  assertEquals(picksDoDia(linhas, agora, "America/Sao_Paulo").map((p) => p.fixture_id), [1]);
  assertEquals(picksDoDia(linhas, agora, "America/Bogota").map((p) => p.fixture_id), [2, 1]);
});

Deno.test("diário es: título, hora de Bogotá, palpite e faixa, sem evidência", () => {
  const molde = moldeDoDiario([linha(1, "2026-12-10 20:00:00", 60, "Média")], CO);
  const t = molde((id) => `https://x/${id}`);
  assert(t.startsWith("⚽ <b>Las oportunidades de hoy</b> · 1 partido con valor"), t);
  assert(t.includes('<a href="https://x/1"><b>Casa 1 × Fora 1</b></a> · 15:00'), t);
  assert(t.includes("Más de 2.5 goles · cuota 1.9 · Score <b>60 · Media</b>"), t);
  assert(!t.includes("Os dois times"), "evidência em português fica fora");
  assert(t.includes("cuanto más alto"));
});

Deno.test("diário pt: o de sempre, com evidência e hora de Brasília", () => {
  const t = moldeDoDiario([linha(1, "2026-12-10 20:00:00", 60), linha(2, "2026-12-10 22:00:00", 50)])(
    (id) => `u${id}`,
  );
  assert(t.startsWith("⚽ <b>As oportunidades de hoje</b> · 2 jogos com valor"));
  assert(t.includes("· 17:00\nMais de 2,5 gols · odd 1.9 · Score <b>60 · Alta</b>\n✓ Os dois times marcam muito"), t);
});

Deno.test("diário: botões e CTA no idioma do grupo", () => {
  const picks = [linha(1, "2026-12-10 20:00:00", 60)];
  const rows = botoesDoDiario(picks, new Map([[1, "p1"]]), "es") as any[];
  assertEquals(rows[0][0].text, "Registrar: Más de 2.5 goles");
  assertEquals(rows[0][0].callback_data, "regbet:p1");
  assertEquals(ctaDoDiario(picks, "es"), { label: "Ver por qué esta oportunidad →", dest: "jogo-1" });
  assertEquals(ctaDoDiario([...picks, linha(2, "2026-12-10 21:00:00", 50)]).label, "Ver o porquê de cada pick →");
});
