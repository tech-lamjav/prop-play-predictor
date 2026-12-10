import { assertEquals } from "./_assert.ts";
import { assinaturaParaCancelar, parametrosDoPortal } from "../shared/parametros-do-portal.ts";

const BASE = { customerId: "cus_1", siteUrl: "https://exemplo.test" };

Deno.test("modo cancelamento abre o fluxo subscription_cancel da assinatura certa", () => {
  const volta = "https://exemplo.test/settings?secao=assinatura";
  assertEquals(parametrosDoPortal({ ...BASE, cancelar: "sub_1" }), {
    customer: "cus_1",
    return_url: volta,
    flow_data: {
      type: "subscription_cancel",
      subscription_cancel: { subscription: "sub_1" },
      after_completion: { type: "redirect", redirect: { return_url: volta } },
    },
  });
});

Deno.test("sem assinatura não gera fluxo: abre o portal normal", () => {
  const normal = { customer: "cus_1", return_url: "https://exemplo.test/settings" };
  assertEquals(parametrosDoPortal(BASE), normal);
  assertEquals(parametrosDoPortal({ ...BASE, cancelar: null }), normal);
});

Deno.test("cancela a assinatura ativa ou em teste", () => {
  for (const status of ["active", "trialing"]) {
    assertEquals(assinaturaParaCancelar([{ id: "sub_1", status }]), "sub_1", status);
  }
});

Deno.test("entre várias, ganha a gravada na conta", () => {
  const duas = [{ id: "sub_1", status: "active" }, { id: "sub_2", status: "trialing" }];
  assertEquals(assinaturaParaCancelar(duas, "sub_2"), "sub_2");
  // Gravada que já não está viva: vale a que está.
  assertEquals(assinaturaParaCancelar(duas, "sub_velha"), "sub_1");
});

Deno.test("não há o que cancelar: encerrada, em atraso ou já marcada para cancelar", () => {
  assertEquals(assinaturaParaCancelar([]), null);
  assertEquals(
    assinaturaParaCancelar([
      { id: "sub_1", status: "canceled" },
      { id: "sub_2", status: "past_due" },
      { id: "sub_3", status: "trialing", cancel_at_period_end: true },
      { id: "sub_4", status: "active", cancel_at: 1_796_000_000 },
    ], "sub_3"),
    null,
  );
});
