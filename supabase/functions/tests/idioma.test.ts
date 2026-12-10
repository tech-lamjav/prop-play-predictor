// Testes do /idioma e do menu de comandos (telegram-webhook/idioma.ts, #623).
import { assert, assertEquals } from "./_assert.ts";
import {
  comandosDoMenu,
  ehComandoIdioma,
  idiomaDoBotao,
  tecladoDeIdioma,
} from "../telegram-webhook/idioma.ts";
import { mensagens } from "../shared/mensagens/index.ts";

Deno.test("/idioma: o comando é reconhecido, inclusive com @ do bot", () => {
  assert(ehComandoIdioma("/idioma"), "puro");
  assert(ehComandoIdioma(" /IDIOMA "), "caixa e espaço");
  assert(ehComandoIdioma("/idioma@BetinhoBot"), "com @");
  assert(!ehComandoIdioma("/idiomas"), "outro comando");
  assert(!ehComandoIdioma("qual idioma?"), "texto livre");
});

Deno.test("teclado: um botão por idioma, com o nome na própria língua e sem emoji", () => {
  const [linha] = tecladoDeIdioma();
  assertEquals(linha.map((b) => b.text), ["Português", "Español"]);
  assertEquals(linha.map((b) => b.callback_data), ["idioma:pt", "idioma:es"]);
  for (const b of linha) assert(!/\p{Extended_Pictographic}/u.test(b.text), b.text);
});

Deno.test("botão: lê o idioma do toque e ignora o que não é dele", () => {
  assertEquals(idiomaDoBotao("idioma:es"), "es");
  assertEquals(idiomaDoBotao("idioma:pt"), "pt");
  assertEquals(idiomaDoBotao("idioma:en"), null);
  assertEquals(idiomaDoBotao("mute:123"), null);
  assertEquals(idiomaDoBotao(undefined), null);
});

Deno.test("a confirmação sai no idioma NOVO, e é ela que prova a troca", () => {
  assert(mensagens("es").idioma.confirmado.includes("español"), "es");
  assert(mensagens("pt").idioma.confirmado.includes("português"), "pt");
});

Deno.test("menu: mesmos comandos nos dois idiomas, com descrição traduzida", () => {
  const pt = comandosDoMenu("pt");
  const es = comandosDoMenu("es");
  assertEquals(pt.map((c) => c.command), es.map((c) => c.command));
  assert(pt.some((c) => c.command === "idioma"), "inclui /idioma");
  assertEquals(es.find((c) => c.command === "idioma")?.description, "Cambiar el idioma");
  for (const c of [...pt, ...es]) {
    // Regras do Telegram: 1–32 caracteres minúsculos no nome, 1–256 na descrição.
    assert(/^[a-z0-9_]{1,32}$/.test(c.command), c.command);
    assert(c.description.length >= 1 && c.description.length <= 256, c.description);
  }
});
