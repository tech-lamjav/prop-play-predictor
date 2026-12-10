// Testes do relógio de quem recebe (shared/relogio.ts, #625).
// A régua do limite diário e, adiante, dos crons por hora local.
import { assertEquals } from "./_assert.ts";
import {
  diaDaSemanaLocal,
  diaLocal,
  diaSeguinte,
  horaLocal,
  inicioDoDiaLocal,
  janelaDoDiaLocal,
  minutoDoDia,
} from "../shared/relogio.ts";

const SP = "America/Sao_Paulo";
const BOG = "America/Bogota";
const SCL = "America/Santiago";

Deno.test("relogio: o mesmo instante é outro dia em Bogotá e em São Paulo", () => {
  // 02:30 UTC = 23:30 de ontem em São Paulo (−3) e 21:30 de ontem em Bogotá (−5)
  const t = new Date("2026-12-10T02:30:00Z");
  assertEquals(diaLocal(t, SP), "2026-12-09");
  assertEquals(diaLocal(t, BOG), "2026-12-09");
  // 04:30 UTC = 01:30 em SP (já é dia 10) e 23:30 em Bogotá (ainda é dia 9)
  const u = new Date("2026-12-10T04:30:00Z");
  assertEquals(diaLocal(u, SP), "2026-12-10");
  assertEquals(diaLocal(u, BOG), "2026-12-09");
});

Deno.test("relogio: hora e minuto do dia no fuso", () => {
  const t = new Date("2026-12-10T15:05:00Z");
  assertEquals(horaLocal(t, SP), 12);
  assertEquals(horaLocal(t, BOG), 10);
  assertEquals(minutoDoDia(t, BOG), 10 * 60 + 5);
  assertEquals(horaLocal(new Date("2026-12-10T05:00:00Z"), BOG), 0, "meia-noite é 0, não 24");
});

Deno.test("relogio: dia da semana local", () => {
  // 2026-12-14 é segunda. 03:00 UTC de segunda ainda é domingo em Bogotá.
  assertEquals(diaDaSemanaLocal(new Date("2026-12-14T03:00:00Z"), BOG), 0);
  assertEquals(diaDaSemanaLocal(new Date("2026-12-14T06:00:00Z"), BOG), 1);
});

Deno.test("relogio: a meia-noite local em UTC", () => {
  assertEquals(inicioDoDiaLocal("2026-12-10", SP).toISOString(), "2026-12-10T03:00:00.000Z");
  assertEquals(inicioDoDiaLocal("2026-12-10", BOG).toISOString(), "2026-12-10T05:00:00.000Z");
  // Santiago em dezembro está no horário de verão (−3); em julho, −4.
  assertEquals(inicioDoDiaLocal("2026-12-10", SCL).toISOString(), "2026-12-10T03:00:00.000Z");
  assertEquals(inicioDoDiaLocal("2026-07-10", SCL).toISOString(), "2026-07-10T04:00:00.000Z");
});

Deno.test("relogio: a janela do dia local tem 24h e contém o instante", () => {
  const t = new Date("2026-12-10T04:30:00Z"); // 23:30 do dia 9 em Bogotá
  const { inicio, fim } = janelaDoDiaLocal(t, BOG);
  assertEquals(inicio.toISOString(), "2026-12-09T05:00:00.000Z");
  assertEquals(fim.toISOString(), "2026-12-10T05:00:00.000Z");
  const sp = janelaDoDiaLocal(t, SP); // 01:30 do dia 10 em SP
  assertEquals(sp.inicio.toISOString(), "2026-12-10T03:00:00.000Z");
});

Deno.test("relogio: dia de troca de horário não tem 24h e a janela acompanha", () => {
  // O Chile volta do horário de inverno no início de setembro: o dia da troca
  // tem 23h. A janela vai de uma meia-noite local à outra, seja quanto for.
  const dias = ["2026-09-05", "2026-09-06", "2026-09-07"];
  for (const d of dias) {
    const ini = inicioDoDiaLocal(d, SCL);
    const fim = inicioDoDiaLocal(diaSeguinte(d), SCL);
    const horas = (fim.getTime() - ini.getTime()) / 3_600_000;
    assertEquals(horas === 23 || horas === 24 || horas === 25, true, `${d}: ${horas}h`);
    assertEquals(diaLocal(ini, SCL), d, `${d}: o início cai no próprio dia`);
    assertEquals(diaLocal(new Date(fim.getTime() - 1), SCL), d, `${d}: o fim é exclusivo`);
  }
});

Deno.test("relogio: dia seguinte atravessa mês e ano", () => {
  assertEquals(diaSeguinte("2026-12-31"), "2027-01-01");
  assertEquals(diaSeguinte("2028-02-28"), "2028-02-29");
});
