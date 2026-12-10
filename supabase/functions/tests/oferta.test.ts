// A oferta pós-teste nos dois idiomas e na janela do relógio da pessoa
// (notify-futebol-oferta/mensagem.ts, #630).
import { assert, assertEquals } from "./_assert.ts";
import { dentroDaJanela, textoDaOferta } from "../notify-futebol-oferta/mensagem.ts";

Deno.test("oferta pt: o texto aprovado, igual ao de sempre", () => {
  const { texto, botao } = textoDaOferta("Ana");
  assert(texto.startsWith("⚽ <b>Ana, seu teste do futebol terminou.</b>"), texto);
  assert(texto.includes("Manda /ofertas que eu paro."));
  assertEquals(botao, "Ver os planos do futebol");
  assert(textoDaOferta(null).texto.startsWith("⚽ <b>E aí, seu teste"));
});

Deno.test("oferta es: espanhol, sem preço, com a saída no corpo", () => {
  const { texto, botao } = textoDaOferta("Andrés <b>", { idioma: "es" });
  assert(texto.startsWith("⚽ <b>Andrés &lt;b&gt;, terminó tu prueba de fútbol.</b>"), texto);
  assert(texto.includes("Envía /ofertas y dejo de enviarlos."));
  assertEquals(botao, "Ver los planes de fútbol");
  assert(textoDaOferta(null, { idioma: "es" }).texto.startsWith("⚽ <b>Terminó tu prueba"));
});

Deno.test("oferta: nenhum preço em nenhum idioma", () => {
  for (const idioma of ["pt", "es"] as const) {
    const { texto } = textoDaOferta("X", { idioma });
    assert(!/R\$|\$|\d+[.,]\d{2}/.test(texto), `${idioma}: sem preço`);
  }
});

Deno.test("oferta: janela 09h–22h59 do relógio de quem recebe", () => {
  // 13:00 UTC = 10h em SP, 8h em Bogotá
  assertEquals(dentroDaJanela(new Date("2026-12-10T13:00:00Z"), "America/Sao_Paulo"), true);
  assertEquals(dentroDaJanela(new Date("2026-12-10T13:00:00Z"), "America/Bogota"), false);
  // 02:30 UTC = 23h30 em SP (fora), 21h30 em Bogotá (dentro)
  assertEquals(dentroDaJanela(new Date("2026-12-11T02:30:00Z"), "America/Sao_Paulo"), false);
  assertEquals(dentroDaJanela(new Date("2026-12-11T02:30:00Z"), "America/Bogota"), true);
});
