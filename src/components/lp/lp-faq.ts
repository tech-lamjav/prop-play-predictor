import type { TFunction } from "i18next";
import type { Mercado, PrecoDaLp } from "@/config/lp-mercados";

export type PerguntaDaLp = { pergunta: string; resposta: string };

const PERGUNTAS = ["quando", "aviso", "cancelar", "cancelarNoTeste", "jaUsei", "tipster", "estatistica"] as const;

/**
 * As perguntas do FAQ de cobrança, já no idioma ativo. A do IVA só existe na
 * LP da Colômbia, e só quando há preço para citar.
 */
export function perguntasDaLp(
  t: TFunction<"lp">,
  mercado: Mercado,
  preco: PrecoDaLp,
): PerguntaDaLp[] {
  const chaves: string[] = [...PERGUNTAS];
  if (mercado === "co" && preco.preco) chaves.push("iva");
  return chaves.map((c) => ({
    pergunta: t(`faq.itens.${c}.p`),
    resposta: t(`faq.itens.${c}.r`, { preco: preco.preco ?? "" }),
  }));
}

/** O dado estruturado FAQPage com as mesmas perguntas da tela. */
export function faqJsonLd(perguntas: PerguntaDaLp[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: perguntas.map(({ pergunta, resposta }) => ({
      "@type": "Question",
      name: pergunta,
      acceptedAnswer: { "@type": "Answer", text: resposta },
    })),
  };
}
