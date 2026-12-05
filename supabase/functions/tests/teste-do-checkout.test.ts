import { assertEquals } from "./_assert.ts";
import {
  DIAS_DE_TESTE,
  parametrosDoTeste,
  testeDoCheckout,
  type HistoricoDoTeste,
} from "../shared/teste-do-checkout.ts";

/**
 * O que este arquivo protege: um teste por pessoa, para sempre (#573).
 *
 * O erro caro é o silencioso: dar um segundo teste a quem já testou. Ninguém
 * reclama de ganhar 3 dias de graça, então só os testes enxergam.
 */

const NUNCA_TESTOU: HistoricoDoTeste = {
  ehAssinatura: true,
  testeAntigoComecouEm: null,
  situacaoDeAssinaturaGravada: null,
  assinaturasAnterioresNoStripe: 0,
};

Deno.test("quem nunca testou nem assinou ganha 3 dias", () => {
  assertEquals(testeDoCheckout(NUNCA_TESTOU), { tipo: "com_teste", dias: 3 });
  assertEquals(DIAS_DE_TESTE, 3);
});

Deno.test("quem usou o teste antigo de 48h vai direto para a cobrança", () => {
  const d = testeDoCheckout({ ...NUNCA_TESTOU, testeAntigoComecouEm: "2026-11-01T12:00:00Z" });
  assertEquals(d.tipo, "sem_teste");
});

Deno.test("ex-assinante, ou quem já esteve no teste novo, não ganha outro", () => {
  for (const s of ["canceled", "trialing", "active", "past_due", "incomplete_expired"]) {
    assertEquals(testeDoCheckout({ ...NUNCA_TESTOU, situacaoDeAssinaturaGravada: s }).tipo, "sem_teste", s);
  }
});

Deno.test("assinatura anterior no Stripe tira o teste mesmo com o banco limpo", () => {
  assertEquals(testeDoCheckout({ ...NUNCA_TESTOU, assinaturasAnterioresNoStripe: 1 }).tipo, "sem_teste");
});

Deno.test("sem conseguir ler o Stripe, não há teste", () => {
  // Na dúvida, cobrar direto: segundo teste é produto de graça que ninguém reclama.
  assertEquals(testeDoCheckout({ ...NUNCA_TESTOU, assinaturasAnterioresNoStripe: null }).tipo, "sem_teste");
});

Deno.test("bolão é pagamento único e nunca leva teste", () => {
  assertEquals(testeDoCheckout({ ...NUNCA_TESTOU, ehAssinatura: false }).tipo, "sem_teste");
});

Deno.test("texto em branco não conta como histórico", () => {
  const d = testeDoCheckout({ ...NUNCA_TESTOU, testeAntigoComecouEm: " ", situacaoDeAssinaturaGravada: "" });
  assertEquals(d.tipo, "com_teste");
});

Deno.test("os parâmetros ligam o teste e cancelam se faltar cartão", () => {
  assertEquals(parametrosDoTeste({ tipo: "com_teste", dias: 3 }), {
    trial_period_days: 3,
    trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
  });
  assertEquals(parametrosDoTeste({ tipo: "sem_teste", motivo: "x" }), null);
});
