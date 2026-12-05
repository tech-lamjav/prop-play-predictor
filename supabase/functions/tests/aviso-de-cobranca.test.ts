import { assert, assertEquals } from "./_assert.ts";
import {
  avisoDaFaturaRecusada,
  cobrancaDoTesteAindaVem,
  diaEmTexto,
  idiomaDaMoeda,
  mensagemDoAviso,
  rotuloDoBotao,
  valorDaAssinatura,
  valorEmTexto,
} from "../shared/aviso-de-cobranca.ts";

/**
 * O que este arquivo protege: que quem testa com cartão saiba, antes, que vai
 * ser cobrado — com o valor certo, no dia certo, na língua certa — e que uma
 * cobrança recusada vire UM aviso, e não um por tentativa (#578, #579).
 */

Deno.test("peso fala espanhol, real fala português", () => {
  assertEquals(idiomaDaMoeda("cop"), "es");
  assertEquals(idiomaDaMoeda("COP"), "es");
  assertEquals(idiomaDaMoeda("brl"), "pt");
  assertEquals(idiomaDaMoeda(null), "pt");
});

Deno.test("o valor sai no formato de quem lê", () => {
  assertEquals(valorEmTexto(3990, "brl"), "R$ 39,90");
  assertEquals(valorEmTexto(4990000, "cop"), "COP 49.900");
});

Deno.test("valor ilegível não vira número na frase", () => {
  assertEquals(valorEmTexto(null, "brl"), null);
  assertEquals(valorEmTexto(0, "brl"), null);
  assertEquals(valorEmTexto(3990, "usd"), null);
});

Deno.test("o dia sai no fuso de quem lê", () => {
  // 02:00 UTC do dia 9 é 23:00 do dia 8 em Brasília e 21:00 do dia 8 em Bogotá.
  assertEquals(diaEmTexto("2026-12-09T02:00:00Z", "pt"), "08/12");
  assertEquals(diaEmTexto("2026-12-09T02:00:00Z", "es"), "08/12");
  assertEquals(diaEmTexto("não é data", "pt"), null);
});

Deno.test("o aviso de 24h diz o valor, o dia e como cancelar", () => {
  const texto = mensagemDoAviso({ tipo: "amanha", idioma: "pt", nome: "Ana", valor: "R$ 39,90", dia: "08/12" });
  assert(texto.includes("Ana, seu teste grátis está acabando"), "título");
  assert(texto.includes("No dia 08/12 vem a primeira cobrança de R$ 39,90"), "valor e dia");
  assert(texto.includes("Cancele antes dessa data e nada é cobrado"), "como cancelar");
});

Deno.test("o aviso em espanhol é inteiro em espanhol", () => {
  const texto = mensagemDoAviso({ tipo: "amanha", idioma: "es", nome: "Juan", valor: "COP 49.900", dia: "08/12" });
  assert(texto.includes("tu prueba gratis está terminando"), "título");
  assert(texto.includes("El 08/12 llega el primer cobro de COP 49.900"), "valor e dia");
  assert(!/cobrança|cartão/.test(texto), "sem português");
  assertEquals(rotuloDoBotao("amanha", "es"), "Administrar suscripción");
});

Deno.test("cobrança recusada leva para trocar o cartão", () => {
  const texto = mensagemDoAviso({ tipo: "falhou", idioma: "pt", nome: "Ana", valor: "R$ 39,90" });
  assert(texto.includes("não conseguimos cobrar seu cartão"), "título");
  assert(texto.includes("A cobrança de R$ 39,90 não passou"), "valor");
  assertEquals(rotuloDoBotao("falhou", "pt"), "Atualizar cartão");
});

Deno.test("sem nome e sem valor, a frase continua inteira", () => {
  const texto = mensagemDoAviso({ tipo: "falhou", idioma: "pt", nome: null, valor: null });
  assert(texto.startsWith("⚠️ <b>Oi,"), "saudação");
  assert(texto.includes("A cobrança não passou"), "sem valor");
});

Deno.test("o nome vem do cadastro e é escapado", () => {
  const texto = mensagemDoAviso({ tipo: "falhou", idioma: "pt", nome: "<b>x</b>", valor: null });
  assert(!texto.includes("<b>x</b>"), "html cru");
});

Deno.test("fatura de assinatura recusada vira um aviso por fatura", () => {
  const a = avisoDaFaturaRecusada({ id: "in_1", amount_due: 3990, currency: "brl", subscription: "sub_1" });
  assertEquals(a, { aplica: true, chave: "falhou:in_1", moeda: "brl", valorEmUnidadeMenor: 3990 });
});

Deno.test("formato novo do Stripe, com a assinatura em parent, também vale", () => {
  const a = avisoDaFaturaRecusada({
    id: "in_2",
    amount_due: 4990000,
    currency: "cop",
    parent: { subscription_details: { subscription: "sub_2" } },
  });
  assertEquals(a.aplica, true);
});

Deno.test("fatura avulsa ou de valor zero não vira aviso", () => {
  assertEquals(avisoDaFaturaRecusada({ id: "in_3", amount_due: 1990, currency: "brl" }).aplica, false);
  assertEquals(avisoDaFaturaRecusada({ id: "in_4", amount_due: 0, subscription: "sub" }).aplica, false);
  assertEquals(avisoDaFaturaRecusada({ amount_due: 10, subscription: "sub" }).aplica, false);
});

Deno.test("o aviso de 24h só sai se a cobrança ainda vem, segundo o Stripe", () => {
  assertEquals(cobrancaDoTesteAindaVem({ status: "trialing", trial_end: 1 }), true);
  assertEquals(cobrancaDoTesteAindaVem({ status: "trialing", trial_end: 1, cancel_at_period_end: true }), false);
  assertEquals(cobrancaDoTesteAindaVem({ status: "trialing", trial_end: 1, cancel_at: 5 }), false);
  assertEquals(cobrancaDoTesteAindaVem({ status: "active", trial_end: 1 }), false);
  assertEquals(cobrancaDoTesteAindaVem({ status: "canceled" }), false);
});

Deno.test("o valor da primeira cobrança soma os itens da assinatura", () => {
  assertEquals(
    valorDaAssinatura({ currency: "cop", items: { data: [{ quantity: 1, price: { unit_amount: 4990000 } }] } }),
    { unidadeMenor: 4990000, moeda: "cop" },
  );
  assertEquals(valorDaAssinatura({ items: { data: [] } }), null);
  assertEquals(valorDaAssinatura({ currency: "brl", items: { data: [{ price: { unit_amount: null } }] } }), null);
});
