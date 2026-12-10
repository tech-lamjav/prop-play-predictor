import { describe, expect, it } from "vitest";
import { PADRAO_DA_MARCA, ROTAS_PUBLICAS } from "@/components/Seo";

// ============================================================================
// A copy do <head> em espanhol, pensada para a busca (#640)
// ============================================================================
// O título e a descrição em espanhol são o snippet que o colombiano vê no
// Google antes de clicar. Três coisas não podem escapar:
//
// 1. TAMANHO. O Google corta o título por volta de 60 caracteres e a descrição
//    por volta de 155. A folga abaixo é pequena de propósito: "cerca de".
// 2. PROMESSA DE GANHO. O Smart Betting é ferramenta de análise, e não casa
//    de apostas nem tipster. Publicidade de jogo na Colômbia é regulada
//    (Coljuegos, Resolução 19054/2023), e "gana dinero" num snippet é
//    exatamente o que não pode aparecer.
// 3. CARA DE CASA DE APOSTAS. Bônus, "apuesta ya", "regístrate y gana" são a
//    linguagem de operador.
// ============================================================================

const TITULO_MAX = 62;
const DESCRICAO_MAX = 160;

const CABECAS = [
  ...ROTAS_PUBLICAS.map((r) => ({ onde: r.path, ...r.traducoes!.es! })),
  { onde: "PADRAO_DA_MARCA", ...PADRAO_DA_MARCA.es },
];

/**
 * Jeitos de prometer ganho ou falar como operador.
 *
 * "sin promesas de ganancia" é a negação que a copy usa de propósito, e por
 * isso o padrão de ganância só pega a forma afirmativa.
 */
const PROMESSA_OU_OPERADOR = [
  /\bgan(a|ar|á|ás|arás|e|es)\b(?!\s+o\s+pierde)/i,
  /(?<!sin\s+promesas?\s+de\s+)ganancias?\b/i,
  /\bgarantiza/i,
  /\bseguro\b/i,
  /\bdinero\s+f[aá]cil/i,
  /\blucro/i,
  /\bbono\b|\bbonus\b|\bbonificaci[oó]n/i,
  /\bapuesta\s+ya\b|\bapuesta\s+ahora\b/i,
  /\b100\s*%/,
];

describe("copy do <head> em espanhol", () => {
  it.each(CABECAS)("$onde: título e descrição no tamanho do snippet", ({ title, description }) => {
    expect(title.length, title).toBeLessThanOrEqual(TITULO_MAX);
    expect(description.length, description).toBeLessThanOrEqual(DESCRICAO_MAX);
  });

  it.each(CABECAS)("$onde: sem promessa de ganho nem linguagem de operador", ({ title, description }) => {
    const texto = `${title} ${description}`;
    const achados = PROMESSA_OU_OPERADOR.filter((re) => re.test(texto)).map(String);
    expect(achados, texto).toEqual([]);
  });

  it("a home e o padrão da marca dizem que é ferramenta de análise", () => {
    const home = ROTAS_PUBLICAS.find((r) => r.path === "/")!.traducoes!.es!;
    for (const { description } of [home, PADRAO_DA_MARCA.es]) {
      expect(description).toMatch(/herramienta de análisis/i);
    }
  });

  it("o espanhol não mostra preço em real: a conta colombiana paga em peso", () => {
    for (const { onde, title, description } of CABECAS) {
      expect(`${title} ${description}`, onde).not.toMatch(/R\$/);
    }
  });

  it("o espanhol usa cuota, e não odd nem momio (glossário do CONTEXT.md)", () => {
    for (const { onde, title, description } of CABECAS) {
      expect(`${title} ${description}`, onde).not.toMatch(/\bodds?\b|\bmomios?\b/i);
    }
  });

  it("a guarda de promessa pega o que deveria pegar", () => {
    for (const ruim of [
      "Gana dinero con el fútbol",
      "Ganancias garantizadas",
      "Bono de bienvenida",
      "Apuesta ya",
      "Acierto 100%",
    ]) {
      expect(
        PROMESSA_OU_OPERADOR.some((re) => re.test(ruim)),
        `deveria acusar: ${ruim}`,
      ).toBe(true);
    }
    expect(PROMESSA_OU_OPERADOR.some((re) => re.test("sin promesas de ganancia"))).toBe(false);
  });
});
