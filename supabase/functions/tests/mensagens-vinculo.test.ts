// Testes do catálogo de mensagens do vínculo (#621) e do dinheiro no jeito de
// quem lê (shared/formato-da-pessoa.ts).
import { assert, assertEquals } from "./_assert.ts";
import { mensagens } from "../shared/mensagens/index.ts";
import { dinheiro, valorDeExemplo } from "../shared/formato-da-pessoa.ts";
import { resolverContexto } from "../shared/contexto-da-pessoa.ts";

const BRASIL = resolverContexto({ pais: "BR" });
const COLOMBIA = resolverContexto({ pais: "CO" });

/** Tira o espaço inquebrável que o Intl usa entre símbolo e número. */
const plano = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

Deno.test("boas-vindas em português: igual ao que o Betinho já mandava", () => {
  const msg = mensagens("pt").vinculo;
  assertEquals(
    msg.boasVindas({ nome: "Ana" }).split("\n")[0],
    "✅ *Conectado, Ana!* Eu sou o Betinho.",
  );
  assertEquals(msg.boasVindas({}).split("\n")[0], "✅ *Conectado!* Eu sou o Betinho.");
  assert(
    plano(msg.primeiraAposta({ valor: valorDeExemplo(BRASIL) })).includes(
      "`Flamengo x Palmeiras - Flamengo vence - Odd 1.85 - R$ 50`",
    ),
    "exemplo em real",
  );
});

Deno.test("boas-vindas em espanhol, com exemplo em peso e cuota com ponto", () => {
  const msg = mensagens("es").vinculo;
  assertEquals(msg.boasVindas({ nome: "Juan" }).split("\n")[0], "✅ *¡Conectado, Juan!* Soy Betinho.");
  const pedido = plano(msg.primeiraAposta({ valor: valorDeExemplo(COLOMBIA) }));
  assert(pedido.startsWith("*¿Registramos tu primera apuesta?*"), "pergunta em espanhol");
  assert(pedido.includes("Cuota 1.85 - $ 20.000`"), `exemplo em peso: ${pedido}`);
});

Deno.test("o vocabulário do glossário: bankroll, e não banca", () => {
  const texto = mensagens("es").vinculo.boasVindas({});
  assert(texto.includes("bankroll"), "bankroll");
  assert(!/\bbanca\b/.test(texto), "sem banca");
});

Deno.test("todas as mensagens do vínculo existem e não estão vazias nos dois idiomas", () => {
  for (const idioma of ["pt", "es"] as const) {
    const msg = mensagens(idioma).vinculo;
    for (const texto of [
      msg.linkExpirado, msg.falhaAoVincular, msg.pedirContato,
      msg.botaoEnviarNumero, msg.contatoSemNumero, msg.contaNaoEncontrada,
    ]) {
      assert(typeof texto === "string" && texto.trim().length > 0, `${idioma}: vazia`);
    }
  }
  assertEquals(mensagens("es").vinculo.linkExpirado.includes("*Conectar mi Telegram*"), true);
});

Deno.test("botão nunca leva emoji (régua de voz do Betinho)", () => {
  for (const idioma of ["pt", "es"] as const) {
    const rotulo = mensagens(idioma).vinculo.botaoEnviarNumero;
    assert(!/\p{Extended_Pictographic}/u.test(rotulo), `${idioma}: ${rotulo}`);
  }
});

Deno.test("idioma desconhecido recebe o catálogo de referência", () => {
  assertEquals(mensagens(null), mensagens("pt"));
  assertEquals(mensagens("xx" as never), mensagens("pt"));
});

// ── dinheiro ────────────────────────────────────────────────────────────────

Deno.test("dinheiro: cada moeda no jeito dela", () => {
  assertEquals(plano(dinheiro(50, BRASIL)), "R$ 50,00");
  assertEquals(plano(dinheiro(1234.5, BRASIL)), "R$ 1.234,50");
  assertEquals(plano(dinheiro(20000, COLOMBIA)), "$ 20.000");
  assertEquals(plano(dinheiro(20000.5, COLOMBIA)), "$ 20.000,50");
});

Deno.test("dinheiro: valor quebrado ou inválido não derruba a mensagem", () => {
  assertEquals(plano(dinheiro(Number.NaN, BRASIL)), "R$ 0,00");
  assertEquals(dinheiro(10, { moeda: "XYZ" }).includes("10"), true);
});

Deno.test("valor de exemplo: redondo e plausível na moeda", () => {
  assertEquals(plano(valorDeExemplo(BRASIL)), "R$ 50");
  assertEquals(plano(valorDeExemplo(COLOMBIA)), "$ 20.000");
  assertEquals(plano(valorDeExemplo(resolverContexto({ pais: "PE" }))), "S/ 20");
});
