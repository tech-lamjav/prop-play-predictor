// ============================================================
// seo-por-idioma.mjs — o que muda no <head> servido e no sitemap por idioma (#634)
//
// Cada página pública tem duas URLs: `/futebol` em português e `/es/futebol` em
// espanhol (#633). O robô do Google e os cards de compartilhamento leem o HTML
// cru, então cada versão precisa sair do build com o seu título, a sua
// descrição, o seu `lang` e o seu `og:locale`, e as duas ligadas por hreflang.
//
// Tudo aqui é PURO (sem fs, sem process): é o que os testes em
// src/seo/gen-route-heads.test.ts e src/seo/gen-sitemap.test.ts exercitam. O
// gen-route-heads e o gen-sitemap só leem a tabela, chamam isto e gravam.
//
// O prefixo espelha src/i18n/caminho-por-idioma.ts (o ponto único do lado da
// aplicação). Não dá para importar aquele arquivo daqui porque ele é TS e lê
// o JSON por alias; a regra é curta e a paridade é testada.
// ============================================================

export const SITE_URL = "https://www.smartbetting.app";

/** Os idiomas do HTML servido. O primeiro é o padrão (sem prefixo e x-default). */
export const IDIOMAS_SERVIDOS = /** @type {const} */ (["pt", "es"]);

/** Como cada idioma se declara no HTML, no Open Graph e no hreflang. */
export const DECLARACAO = {
  pt: { prefixo: "", htmlLang: "pt-BR", ogLocale: "pt_BR", hreflang: "pt-BR" },
  // es-419 é o espanhol da América Latina; no hreflang fica só `es`, que vale
  // para qualquer região (o espanhol do site é pan-hispânico, CONTEXT.md).
  es: { prefixo: "/es", htmlLang: "es-419", ogLocale: "es_LA", hreflang: "es" },
};

/** `/futebol` → `/es/futebol`; a raiz `/` → `/es`. Português fica como está. */
export function caminhoNoIdioma(caminho, idioma) {
  const { prefixo } = DECLARACAO[idioma];
  if (!prefixo) return caminho;
  return caminho === "/" ? prefixo : `${prefixo}${caminho}`;
}

export function toAbsolute(pathOrUrl) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

/**
 * As alternativas de idioma de uma página: uma por idioma e o `x-default`, que
 * aponta para o português. Recebe o caminho CANÔNICO no padrão (para /termos,
 * é /privacidade), porque hreflang só deve ligar páginas canônicas.
 */
export function alternativas(caminhoCanonico) {
  return [
    ...IDIOMAS_SERVIDOS.map((idioma) => ({
      hreflang: DECLARACAO[idioma].hreflang,
      href: toAbsolute(caminhoNoIdioma(caminhoCanonico, idioma)),
    })),
    {
      hreflang: "x-default",
      href: toAbsolute(caminhoNoIdioma(caminhoCanonico, IDIOMAS_SERVIDOS[0])),
    },
  ];
}

/**
 * A rota da tabela vista num idioma: caminho, canonical e copy daquele idioma.
 * Rota pública sem `traducoes.es` LANÇA, e é isso que faz o build falhar em vez
 * de publicar `/es/...` com o <head> em português.
 */
export function rotaNoIdioma(route, idioma) {
  const traducao = idioma === "pt" ? undefined : route.traducoes?.[idioma];
  if (idioma !== "pt" && (!traducao?.title || !traducao?.description)) {
    throw new Error(
      `[seo] a rota ${route.path} não tem traducoes.${idioma} (title e description) ` +
        `em src/seo/public-routes.json. Toda rota pública precisa da versão em "${idioma}".`,
    );
  }
  const canonicoNoPadrao = route.canonical ?? route.path;
  return {
    path: caminhoNoIdioma(route.path, idioma),
    title: traducao?.title ?? route.title,
    description: traducao?.description ?? route.description,
    // Sem imagem no idioma, cai na do português.
    image: traducao?.image ?? route.image,
    // Cada versão canonicaliza para SI mesma: /es/termos → /es/privacidade.
    canonical: caminhoNoIdioma(canonicoNoPadrao, idioma),
    alternativas: alternativas(canonicoNoPadrao),
  };
}

/** Confere a tabela inteira: lança na primeira rota sem tradução. */
export function exigirTraducoes(routes) {
  for (const route of routes) {
    for (const idioma of IDIOMAS_SERVIDOS) rotaNoIdioma(route, idioma);
  }
}

/**
 * O sitemap: as duas URLs de cada rota com `sitemap`, cada uma com os
 * alternates `xhtml:link` das duas línguas e o `x-default`. `lastmodDe` existe
 * para o lastmod poder vir de outra fonte (o histórico do git) sem mexer aqui.
 */
export function buildSitemapXml(routes, lastmodDe = (r) => r.sitemap.lastmod) {
  const indexadas = routes.filter((r) => r.sitemap);
  exigirTraducoes(indexadas);

  const body = indexadas
    .flatMap((r) =>
      IDIOMAS_SERVIDOS.map((idioma) => {
        const naLingua = rotaNoIdioma(r, idioma);
        const links = naLingua.alternativas
          .map(
            (a) =>
              `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />\n`,
          )
          .join("");
        return (
          `  <url>\n` +
          `    <loc>${toAbsolute(naLingua.path)}</loc>\n` +
          links +
          `    <lastmod>${lastmodDe(r)}</lastmod>\n` +
          `    <changefreq>${r.sitemap.changefreq}</changefreq>\n` +
          `    <priority>${r.sitemap.priority}</priority>\n` +
          `  </url>`
        );
      }),
    )
    .join("\n");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    `${body}\n` +
    `</urlset>\n`
  );
}
