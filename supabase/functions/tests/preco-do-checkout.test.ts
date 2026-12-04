import { assertEquals } from "./_assert.ts";
import { precoDoCheckout, type PrecosEmPeso } from "../shared/preco-do-checkout.ts";

/**
 * O que este arquivo protege: quem é cobrado em peso, e com que imposto.
 *
 * A conta colombiana é cobrada em COP com o IVA de 19% DENTRO do preço. Os
 * dois erros caros: cobrar um colombiano em real (venda sem IVA recolhido) e
 * cobrar um não colombiano no preço em peso (fatura sem imposto, que o
 * registro de pagamentos recusa).
 */

const BETINHO = "price_betinho_brl";
const FUTEBOL = "price_futebol_brl";

const PRECOS: PrecosEmPeso = {
  porPrecoEmReais: { [BETINHO]: "price_betinho_cop", [FUTEBOL]: "price_futebol_cop" },
  aliquotaIva: "txr_iva_co",
};

function escolha(priceId: string, pais: string | null, precos = PRECOS) {
  const r = precoDoCheckout(priceId, pais, precos);
  if (r.tipo !== "cobrar") throw new Error(`esperava cobrar, veio recusa: ${r.motivo}`);
  return r;
}

Deno.test("conta colombiana é cobrada no preço em peso do mesmo plano", () => {
  const r = escolha(FUTEBOL, "CO");
  assertEquals(r.priceId, "price_futebol_cop");
  assertEquals(r.moeda, "COP");
});

Deno.test("conta colombiana leva a alíquota de IVA e o endereço obrigatório", () => {
  const r = escolha(BETINHO, "CO");
  assertEquals(r.aliquotaIva, "txr_iva_co");
  assertEquals(r.exigirEndereco, true);
});

Deno.test("país em minúsculas também é Colômbia", () => {
  assertEquals(escolha(BETINHO, "co").moeda, "COP");
});

Deno.test("conta de outro país continua exatamente como hoje", () => {
  for (const pais of ["BR", "PE", "AR", null]) {
    const r = escolha(FUTEBOL, pais);
    assertEquals(r.priceId, FUTEBOL);
    assertEquals(r.moeda, "BRL");
    assertEquals(r.aliquotaIva, null);
    assertEquals(r.exigirEndereco, false);
  }
});

Deno.test("⚠️ plano sem preço em peso não é vendido em real para um colombiano", () => {
  // Vender em real seria uma venda colombiana sem IVA recolhido.
  const r = precoDoCheckout("price_bolao_brl", "CO", PRECOS);
  assertEquals(r.tipo, "recusa");
  if (r.tipo === "recusa") assertEquals(r.motivo, "plano sem preco em peso");
});

Deno.test("⚠️ sem alíquota de IVA configurada, a Colômbia não compra", () => {
  const r = precoDoCheckout(FUTEBOL, "CO", { ...PRECOS, aliquotaIva: null });
  assertEquals(r.tipo, "recusa");
  if (r.tipo === "recusa") assertEquals(r.motivo, "sem aliquota de IVA configurada");
});

Deno.test("⚠️ o preço em peso não é vendido para quem não é da Colômbia", () => {
  // Sem a alíquota, a fatura sairia em peso sem imposto.
  const r = precoDoCheckout("price_futebol_cop", "BR", PRECOS);
  assertEquals(r.tipo, "recusa");
  if (r.tipo === "recusa") assertEquals(r.motivo, "preco em peso so para conta colombiana");
});

Deno.test("sem preço em peso configurado, quem não é da Colômbia não sente nada", () => {
  const r = escolha(FUTEBOL, "BR", { porPrecoEmReais: {}, aliquotaIva: null });
  assertEquals(r.priceId, FUTEBOL);
});
