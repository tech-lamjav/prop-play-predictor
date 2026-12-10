// Testes do parsing de valor do item 15 (telegram-webhook/stake.ts).
// Regra-mestra: decisão pela FORMA (número puro × resto) — um registro de
// aposta real nunca é interceptado.
import { assert, assertEquals } from "./_assert.ts";
import { isBareNumber, parseStake } from "../telegram-webhook/stake.ts";

// ── parseStake ──
Deno.test("parseStake: '75' → 75", () => assertEquals(parseStake("75"), 75));
Deno.test("parseStake: 'R$ 50' → 50", () => assertEquals(parseStake("R$ 50"), 50));
Deno.test("parseStake: '50,00' → 50 (vírgula)", () => assertEquals(parseStake("50,00"), 50));
Deno.test("parseStake: '12.5' → 12.5", () => assertEquals(parseStake("12.5"), 12.5));
Deno.test("parseStake: sem dígito → null", () => assertEquals(parseStake("cinquenta reais"), null));
Deno.test("parseStake: zero → null", () => assertEquals(parseStake("0"), null));
Deno.test("parseStake: acima do teto (1M) → null", () => assertEquals(parseStake("2000000"), null));

// ── isBareNumber (o portão do interceptador) ──
Deno.test("bare: '75' ✓", () => assert(isBareNumber("75")));
Deno.test("bare: 'r$ 50,5' ✓", () => assert(isBareNumber("r$ 50,5")));
Deno.test("bare: '50 reais' ✓", () => assert(isBareNumber("50 reais")));
Deno.test("bare: '30 conto' ✓", () => assert(isBareNumber("30 conto")));
Deno.test("NÃO bare: aposta real nunca intercepta", () => {
  assert(!isBareNumber("Palmeiras ML 50"));
  assert(!isBareNumber("ganhei 50 na bet"));
  assert(!isBareNumber("Mais de 2.5 gols, odd 1.80, R$ 50"));
});
Deno.test("NÃO bare: vazio/ruído", () => {
  assert(!isBareNumber(""));
  assert(!isBareNumber("ok"));
});

// ── #625: valores em peso (ponto = milhar) e jeito de escrever em espanhol ──
Deno.test("parseStake: '20.000' → 20000 (milhar, não decimal)", () => assertEquals(parseStake("20.000"), 20000));
Deno.test("parseStake: '$ 1.500.000' → 1500000 com teto da moeda", () =>
  assertEquals(parseStake("$ 1.500.000", 400_000_000), 1_500_000));
Deno.test("parseStake: '1.234,56' → 1234.56", () => assertEquals(parseStake("1.234,56"), 1234.56));
Deno.test("parseStake: '1,234.56' → 1234.56", () => assertEquals(parseStake("1,234.56"), 1234.56));
Deno.test("parseStake: '20 mil pesos' → 20000", () => assertEquals(parseStake("20 mil pesos"), 20000));
Deno.test("parseStake: '20k' → 20000", () => assertEquals(parseStake("20k"), 20000));
Deno.test("parseStake: '0.500' não é milhar (começa com zero) → 0.5", () => assertEquals(parseStake("0.500"), 0.5));
Deno.test("parseStake: teto padrão continua 1M", () => assertEquals(parseStake("1.500.000"), null));
Deno.test("bare: '$ 20.000' ✓", () => assert(isBareNumber("$ 20.000")));
Deno.test("bare: '20 mil pesos' ✓", () => assert(isBareNumber("20 mil pesos")));
Deno.test("bare: '50000 cop' ✓", () => assert(isBareNumber("50000 cop")));
Deno.test("NÃO bare: aposta em espanhol nunca intercepta", () => {
  assert(!isBareNumber("Millonarios gana 20.000"));
  assert(!isBareNumber("Más de 2.5 goles cuota 1.80 $ 20.000"));
});
