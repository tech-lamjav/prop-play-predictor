// Testes do contexto da pessoa (shared/contexto-da-pessoa.ts, #621).
// A pergunta de cada teste é a que a mensagem faz: em que idioma, em que
// relógio e em que moeda eu escrevo para esta pessoa?
import { assertEquals } from "./_assert.ts";
import {
  CONTEXTO_PADRAO,
  carregarContexto,
  carregarContextos,
  ehFuso,
  idiomaDaMarca,
  resolverContexto,
} from "../shared/contexto-da-pessoa.ts";

const BRASIL = { idioma: "pt", fuso: "America/Sao_Paulo", moeda: "BRL" };

// ── idioma ──────────────────────────────────────────────────────────────────

Deno.test("sem sinal nenhum: português, Brasília e real — o que todo mundo recebia", () => {
  assertEquals(resolverContexto({}), BRASIL);
  assertEquals(resolverContexto({ idioma: null, fuso: null, pais: null }), BRASIL);
});

Deno.test("idioma escolhido ganha do país do cadastro", () => {
  assertEquals(resolverContexto({ idioma: "pt", pais: "CO" }).idioma, "pt");
  assertEquals(resolverContexto({ idioma: "es", pais: "BR" }).idioma, "es");
});

Deno.test("sem escolha, o país do cadastro decide: Colômbia fala espanhol", () => {
  assertEquals(resolverContexto({ pais: "CO" }).idioma, "es");
  assertEquals(resolverContexto({ pais: "pe" }).idioma, "es");
  assertEquals(resolverContexto({ pais: " MX " }).idioma, "es");
});

Deno.test("país lusófono fica no português; país de língua que o produto não fala cai no padrão", () => {
  assertEquals(resolverContexto({ pais: "PT" }).idioma, "pt");
  assertEquals(resolverContexto({ pais: "AO" }).idioma, "pt");
  assertEquals(resolverContexto({ pais: "US" }).idioma, "pt");
  assertEquals(resolverContexto({ pais: "JP" }).idioma, "pt");
});

Deno.test("idioma gravado que o produto não fala conta como ausente, e não como escolha", () => {
  assertEquals(resolverContexto({ idioma: "en", pais: "CO" }).idioma, "es");
  assertEquals(resolverContexto({ idioma: "", pais: "CO" }).idioma, "es");
  assertEquals(resolverContexto({ idioma: "ES" }).idioma, "es");
});

Deno.test("sem conta vinculada, vale o idioma do aparelho no Telegram", () => {
  assertEquals(resolverContexto(null, "es").idioma, "es");
  assertEquals(resolverContexto(null, "es-419").idioma, "es");
  assertEquals(resolverContexto(null, "pt-br").idioma, "pt");
  assertEquals(resolverContexto(null, "en").idioma, "pt");
  assertEquals(resolverContexto(null, undefined), BRASIL);
});

Deno.test("com conta, o idioma do aparelho não decide nada", () => {
  // O cadastro brasileiro com Telegram em espanhol continua em português: o
  // país declarado é sinal melhor que a língua do celular.
  assertEquals(resolverContexto({ pais: "BR" }, "es").idioma, "pt");
});

Deno.test("idiomaDaMarca: tira a região e ignora o que não fala", () => {
  assertEquals(idiomaDaMarca("es-CO"), "es");
  assertEquals(idiomaDaMarca("PT_BR"), "pt");
  assertEquals(idiomaDaMarca("fr"), null);
  assertEquals(idiomaDaMarca(null), null);
});

// ── fuso ────────────────────────────────────────────────────────────────────

Deno.test("fuso do navegador ganha do país", () => {
  assertEquals(resolverContexto({ fuso: "America/Manaus", pais: "BR" }).fuso, "America/Manaus");
  assertEquals(resolverContexto({ fuso: "America/Bogota", pais: "BR" }).fuso, "America/Bogota");
});

Deno.test("sem fuso, o principal do país; sem país, Brasília", () => {
  assertEquals(resolverContexto({ pais: "CO" }).fuso, "America/Bogota");
  assertEquals(resolverContexto({ pais: "MX" }).fuso, "America/Mexico_City");
  assertEquals(resolverContexto({ pais: "XX" }).fuso, "America/Sao_Paulo");
});

Deno.test("fuso inválido conta como ausente: um envio não pode cair por causa dele", () => {
  assertEquals(resolverContexto({ fuso: "Marte/Olympus", pais: "CO" }).fuso, "America/Bogota");
  assertEquals(resolverContexto({ fuso: "", pais: "PE" }).fuso, "America/Lima");
  assertEquals(ehFuso("America/Bogota"), true);
  assertEquals(ehFuso("Bogota"), false);
  assertEquals(ehFuso(42), false);
});

// ── moeda ───────────────────────────────────────────────────────────────────

Deno.test("moeda segue o país do cadastro, como a banca no site", () => {
  assertEquals(resolverContexto({ pais: "CO" }).moeda, "COP");
  assertEquals(resolverContexto({ pais: "PE" }).moeda, "PEN");
  assertEquals(resolverContexto({ pais: "BR", idioma: "es" }).moeda, "BRL");
  assertEquals(resolverContexto({ pais: null }).moeda, "BRL");
});

Deno.test("o colombiano completo", () => {
  assertEquals(resolverContexto({ pais: "CO" }), {
    idioma: "es",
    fuso: "America/Bogota",
    moeda: "COP",
  });
});

// ── leitura no banco ────────────────────────────────────────────────────────

function bancoQueResponde(data: unknown, error: { message: string } | null = null) {
  const chamadas: unknown[] = [];
  return {
    chamadas,
    rpc: (fn: string, args: Record<string, unknown>) => {
      chamadas.push({ fn, args });
      return Promise.resolve({ data, error });
    },
  };
}

Deno.test("carregarContextos: uma ida ao banco para o lote, sem repetir id", async () => {
  const banco = bancoQueResponde([
    { user_id: "a", idioma: null, fuso: null, pais: "CO" },
    { user_id: "b", idioma: "pt", fuso: "America/Manaus", pais: "BR" },
  ]);
  const ctx = await carregarContextos(banco, ["a", "b", "a", ""]);
  assertEquals(banco.chamadas, [{ fn: "sinais_do_contexto", args: { p_ids: ["a", "b"] } }]);
  assertEquals(ctx.get("a"), { idioma: "es", fuso: "America/Bogota", moeda: "COP" });
  assertEquals(ctx.get("b"), { idioma: "pt", fuso: "America/Manaus", moeda: "BRL" });
});

Deno.test("carregarContextos: quem não volta do banco recebe o padrão", async () => {
  const ctx = await carregarContextos(bancoQueResponde([]), ["sumiu"]);
  assertEquals(ctx.get("sumiu"), { ...CONTEXTO_PADRAO });
});

Deno.test("carregarContextos: banco fora do ar não derruba o envio — todo mundo no padrão", async () => {
  const ctx = await carregarContextos(bancoQueResponde(null, { message: "timeout" }), ["a", "b"]);
  assertEquals(ctx.get("a"), { ...CONTEXTO_PADRAO });
  assertEquals(ctx.get("b"), { ...CONTEXTO_PADRAO });
});

Deno.test("carregarContextos: lista vazia nem vai ao banco", async () => {
  const banco = bancoQueResponde([]);
  const ctx = await carregarContextos(banco, []);
  assertEquals(ctx.size, 0);
  assertEquals(banco.chamadas.length, 0);
});

Deno.test("carregarContexto: o de uma pessoa só", async () => {
  const ctx = await carregarContexto(
    bancoQueResponde([{ user_id: "a", idioma: "es", fuso: null, pais: null }]),
    "a",
  );
  assertEquals(ctx, { idioma: "es", fuso: "America/Sao_Paulo", moeda: "BRL" });
});
