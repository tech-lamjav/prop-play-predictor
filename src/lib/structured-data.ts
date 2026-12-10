// ============================================================
// structured-data.ts — helpers de JSON-LD (schema.org).
// Regra de ouro do Google: o conteúdo do JSON-LD PRECISA bater com o que está
// visível na página. Por isso os helpers recebem os MESMOS dados que a tela
// renderiza (ex.: o array de FAQ) — nunca duplique o texto num lugar só pro
// schema, senão vira "structured data mismatch" e o Google descarta.
// ============================================================

import { SITE_URL } from "@/components/Seo";
import type { Idioma } from "@/i18n/idiomas";

/** O `inLanguage` que cada idioma declara no JSON-LD. */
export const IN_LANGUAGE: Record<Idioma, string> = { pt: "pt-BR", es: "es" };

export type FaqItem = { q: string; a: string };

/** FAQPage a partir da MESMA lista de perguntas que a página renderiza.
 *  Elegível a rich result de FAQ no Google. */
export function faqPageSchema(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };
}

/** WebSite do site — ajuda o Google a entender o nome/idioma do site.
 *  Sem SearchAction de propósito: não há endpoint público de busca por URL
 *  (inventar um daria erro de validação). */
export function webSiteSchema(idioma: Idioma = "pt") {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Smart Betting",
    url: idioma === "pt" ? SITE_URL : `${SITE_URL}/${idioma}`,
    inLanguage: IN_LANGUAGE[idioma],
  };
}

/**
 * O JSON-LD de uma página no idioma em que ela está (#635). Fora do português,
 * todo schema declara o idioma da página em `inLanguage` (sobrescrevendo o que
 * vier); o português sai como veio, para a versão de referência não mudar.
 * O <Seo> aplica isto a todo `jsonLd`, então as páginas não precisam lembrar.
 */
export function jsonLdNoIdioma<T extends object>(schema: T, idioma: Idioma): T {
  if (idioma === "pt") return schema;
  return { ...schema, inLanguage: IN_LANGUAGE[idioma] };
}
