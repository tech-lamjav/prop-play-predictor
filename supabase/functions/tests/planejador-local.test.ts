// O planejador de hora local (shared/planejador-local.ts, #628).
import { assertEquals } from "./_assert.ts";
import { type Agenda, decidirEnvio } from "../shared/planejador-local.ts";

const DIARIO: Agenda = { hora: 10, horasDeAtraso: 4 };
const SP = "America/Sao_Paulo";
const BOG = "America/Bogota";
const t = (iso: string) => new Date(iso);
const recebe = (agora: string, fuso: string, ultimo: string | null = null, agenda = DIARIO) =>
  decidirEnvio(t(agora), fuso, ultimo, agenda);

Deno.test("planejador: a rodada das 13:00 UTC é 10h em SP e 8h em Bogotá", () => {
  assertEquals(recebe("2026-12-10T13:00:00Z", SP).recebe, true);
  const bog = recebe("2026-12-10T13:00:00Z", BOG);
  assertEquals(bog.recebe, false);
  assertEquals(bog.recebe === false && bog.motivo, "antes-da-hora");
  // 15:00 UTC = 10h em Bogotá
  assertEquals(recebe("2026-12-10T15:00:00Z", BOG).recebe, true);
});

Deno.test("planejador: no máximo um envio por dia local", () => {
  const r = recebe("2026-12-10T16:00:00Z", BOG, "2026-12-10T15:00:00Z");
  assertEquals(r.recebe === false && r.motivo, "ja-recebeu-hoje");
});

Deno.test("planejador: o envio de ontem não trava hoje (virada do dia)", () => {
  assertEquals(recebe("2026-12-11T15:00:00Z", BOG, "2026-12-10T15:00:00Z").recebe, true);
});

Deno.test("planejador: a virada é a meia-noite LOCAL, não a de Brasília", () => {
  // Último envio às 04:30 UTC do dia 11 = 23:30 do dia 10 em Bogotá. Às 15:00
  // UTC do dia 11 (10h do dia 11 em Bogotá) ela recebe: foi outro dia LOCAL,
  // embora em Brasília os dois instantes caiam no mesmo dia 11.
  assertEquals(recebe("2026-12-11T15:00:00Z", BOG, "2026-12-11T04:30:00Z").recebe, true);
});

Deno.test("planejador: rodada atrasada entrega até o fim da janela", () => {
  assertEquals(recebe("2026-12-10T16:00:00Z", SP).recebe, true, "13h em SP");
  const tarde = recebe("2026-12-10T17:00:00Z", SP); // 14h em SP
  assertEquals(tarde.recebe === false && tarde.motivo, "depois-da-janela");
});

Deno.test("planejador: dia da semana e minuto (resumo de segunda às 9h30)", () => {
  const SEMANAL: Agenda = { hora: 9, minuto: 30, horasDeAtraso: 3, diaDaSemana: 1 };
  // 2026-12-14 é segunda. 12:00 UTC = 9h em SP: antes das 9h30.
  assertEquals(recebe("2026-12-14T12:00:00Z", SP, null, SEMANAL).recebe, false);
  assertEquals(recebe("2026-12-14T13:00:00Z", SP, null, SEMANAL).recebe, true, "10h em SP");
  // 03:00 UTC de segunda ainda é domingo em Bogotá
  const dom = recebe("2026-12-14T03:00:00Z", BOG, null, SEMANAL);
  assertEquals(dom.recebe === false && dom.motivo, "outro-dia-da-semana");
  assertEquals(recebe("2026-12-14T15:00:00Z", BOG, null, SEMANAL).recebe, true, "10h de segunda em Bogotá");
});

Deno.test("planejador: devolve o dia local, que vira o lote do envio", () => {
  assertEquals(recebe("2026-12-11T04:30:00Z", BOG).dia, "2026-12-10");
});
