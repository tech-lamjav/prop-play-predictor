import { assert } from "./_assert.ts";
import {
  brtQuando,
  type PublishedMessageOpportunity,
  publishedMessageText,
} from "../notify-published-opportunities/message.ts";

const opportunity = (
  fixture_id: number,
  score: number,
): PublishedMessageOpportunity => ({
  alert_id: `alert-${fixture_id}`,
  fixture_id,
  home_team_name: `Casa ${fixture_id}`,
  away_team_name: `Fora ${fixture_id}`,
  competition: "Brasileirão",
  kickoff_utc: "2026-08-27T19:30:00.000Z",
  market: "goals_over_under",
  outcome: "Over",
  line_value: 1.5,
  best_odd: 1.8,
  score,
  faixa: "Média",
  evidencias: ["O jogo cria chances dos dois lados"],
});

// O relógio entra por parâmetro porque "Hoje" e "Amanhã" só existem em
// relação a ele. Sem fixar, o teste passaria hoje e quebraria amanhã.
const NO_DIA = new Date("2026-08-27T12:00:00.000Z");

Deno.test("mensagem de publicação: oportunidade única aponta a nova leitura", () => {
  const text = publishedMessageText(
    [opportunity(1, 46)],
    new Map([["alert-1", "https://example.test/jogo-1"]]),
    NO_DIA,
  );

  assert(text.includes("Nova oportunidade mapeada"), "título individual");
  assert(text.includes("Casa 1 × Fora 1"), "jogo");
  assert(
    text.includes("Mais de 1,5 gols · odd 1.8 · Score <b>46 · Média</b>"),
    "dados da oportunidade",
  );
});

Deno.test("mensagem de publicação: lote grande detalha as três maiores e aponta o restante no painel", () => {
  const text = publishedMessageText(
    [
      opportunity(1, 40),
      opportunity(2, 64),
      opportunity(3, 58),
      opportunity(4, 70),
    ],
    new Map([
      ["alert-1", "u1"],
      ["alert-2", "u2"],
      ["alert-3", "u3"],
      ["alert-4", "u4"],
    ]),
  );

  assert(text.includes("Novas oportunidades mapeadas"), "título consolidado");
  assert(text.includes("4 no painel"), "quantidade consolidada");
  assert(text.includes("Casa 4 × Fora 4"), "maior Score entra");
  assert(text.includes("Casa 2 × Fora 2"), "segunda maior entra");
  assert(text.includes("Casa 3 × Fora 3"), "terceira maior entra");
  assert(!text.includes("Casa 1 × Fora 1"), "quarta não ocupa detalhe");
  assert(text.includes("+ 1 oportunidade no painel."), "restante explícito");
});

// ============================================================
// Quando o jogo começa
// ============================================================
// A hora sozinha não dizia se era daqui a pouco ou outro dia, e o lote mistura
// os dois. A conversão é em Brasília, não no fuso de quem roda o teste.
// ============================================================

Deno.test("quando: jogo do mesmo dia é 'Hoje'", () => {
  // 19:30 UTC é 16:30 em Brasília, mesmo dia civil.
  assert(
    brtQuando("2026-08-27T19:30:00.000Z", new Date("2026-08-27T12:00:00.000Z")) ===
      "Hoje 16:30",
    "mesmo dia",
  );
});

Deno.test("quando: jogo do dia seguinte é 'Amanhã'", () => {
  assert(
    brtQuando("2026-08-28T19:30:00.000Z", new Date("2026-08-27T12:00:00.000Z")) ===
      "Amanhã 16:30",
    "dia seguinte",
  );
});

Deno.test("quando: mais longe que amanhã traz dia da semana e data", () => {
  // 2026-08-29 é um sábado.
  assert(
    brtQuando("2026-08-29T19:30:00.000Z", new Date("2026-08-27T12:00:00.000Z")) ===
      "Sáb 29/08 16:30",
    "dia da semana e data",
  );
});

Deno.test("quando: a virada do dia segue Brasília, não o UTC", () => {
  // 01:00 UTC do dia 28 ainda é 22:00 do dia 27 em Brasília: quem recebe às
  // 20h precisa ler "Hoje", e não "Amanhã".
  assert(
    brtQuando("2026-08-28T01:00:00.000Z", new Date("2026-08-27T23:00:00.000Z")) ===
      "Hoje 22:00",
    "dia civil de Brasília",
  );
});

Deno.test("mensagem de publicação: a data acompanha a hora do jogo", () => {
  const text = publishedMessageText(
    [opportunity(1, 46)],
    new Map([["alert-1", "u1"]]),
    new Date("2026-08-26T12:00:00.000Z"),
  );

  assert(text.includes("· Amanhã 16:30"), "data junto da hora");
});

// ============================================================
// #627 — o alerta no idioma e no relógio de cada grupo
// ============================================================
import { assertEquals } from "./_assert.ts";
import {
  botoesDeRegistrar,
  moldeDoAlerta,
  quandoLocal,
} from "../notify-published-opportunities/message.ts";
import type { ContextoDaPessoa } from "../shared/contexto-da-pessoa.ts";

const CO: ContextoDaPessoa = { idioma: "es", fuso: "America/Bogota", moeda: "COP" };

Deno.test("alerta es: título, palpite, cuota com ponto, faixa traduzida, sem evidência", () => {
  const text = publishedMessageText(
    [opportunity(1, 46)],
    new Map([["alert-1", "https://example.test/jogo-1"]]),
    NO_DIA,
    CO,
  );
  assert(text.includes("Nueva oportunidad en el panel"), text);
  assert(text.includes("Más de 1.5 goles · cuota 1.8 · Score <b>46 · Media</b>"), text);
  assert(!text.includes("O jogo cria chances"), "evidência em português fica fora");
  assert(text.includes("Lectura de riesgo, no recomendación de apuesta."));
  assert(!/Hoje|Amanhã|gols|odd /.test(text), "nada em português");
});

Deno.test("alerta pt: a evidência continua", () => {
  const text = publishedMessageText([opportunity(1, 46)], new Map(), NO_DIA);
  assert(text.includes("✓ O jogo cria chances dos dois lados"));
});

Deno.test("alerta es: hora de Bogotá, e 'Hoy' pelo dia de Bogotá", () => {
  // 19:30 UTC = 14:30 em Bogotá (−5)
  assertEquals(quandoLocal("2026-08-27T19:30:00.000Z", NO_DIA, CO), "Hoy 14:30");
  assertEquals(quandoLocal("2026-08-28T19:30:00.000Z", NO_DIA, CO), "Mañana 14:30");
  // 2026-08-29 é sábado
  assertEquals(quandoLocal("2026-08-29T19:30:00.000Z", NO_DIA, CO), "Sáb 29/08 14:30");
});

Deno.test("alerta es: a virada do dia é a de Bogotá, não a de Brasília", () => {
  // 04:00 UTC do dia 28 = 01:00 do dia 28 em SP, mas 23:00 do dia 27 em Bogotá.
  const agora = new Date("2026-08-27T22:00:00.000Z");
  assertEquals(quandoLocal("2026-08-28T04:00:00.000Z", agora, CO), "Hoy 23:00");
  assertEquals(brtQuando("2026-08-28T04:00:00.000Z", agora), "Amanhã 01:00");
});

Deno.test("alerta: o molde do grupo serve a várias pessoas com links diferentes", () => {
  const molde = moldeDoAlerta([opportunity(1, 46)], NO_DIA, CO);
  const a = molde(new Map([["alert-1", "https://a"]]));
  const b = molde(new Map([["alert-1", "https://b"]]));
  assert(a.includes('href="https://a"') && b.includes('href="https://b"'));
  assertEquals(a.replace("https://a", "X"), b.replace("https://b", "X"), "o resto é igual");
});

Deno.test("alerta es: botões de registrar em espanhol, sem emoji, mesmo callback", () => {
  const rows = botoesDeRegistrar(
    [opportunity(1, 46)],
    new Map([["alert-1", "pick-1"]]),
    "es",
  ) as Array<Array<{ text: string; callback_data: string }>>;
  assertEquals(rows[0][0].text, "Registrar: Más de 1.5 goles");
  assertEquals(rows[0][0].callback_data, "regpub:pick-1");
  const pt = botoesDeRegistrar([opportunity(1, 46)], new Map([["alert-1", "pick-1"]])) as any[];
  assertEquals(pt[0][0].text, "📋 Registrar: Mais de 1,5 gols");
});
