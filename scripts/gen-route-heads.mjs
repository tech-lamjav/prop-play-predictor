// ============================================================
// gen-route-heads.mjs — gera um HTML por rota pública com o <head> já correto.
//
// O PROBLEMA: o site é uma SPA. O servidor entrega um index.html quase vazio e
// o JavaScript preenche o <head> depois (via <Seo>/Helmet). Os robôs de
// WhatsApp, Facebook, Telegram e X NÃO rodam JavaScript: leem o HTML cru e
// param. Resultado, sem isto: todo link compartilhado mostra o card da raiz,
// não importa a página.
//
// A SOLUÇÃO: no fim do build, copiar o index.html para dist/<rota>/index.html
// trocando o bloco entre os marcadores `seo:head` pelas tags daquela rota.
// A Vercel checa o sistema de arquivos ANTES de aplicar o rewrite catch-all
// (é por isso que /logo.png funciona hoje), então esses arquivos são servidos
// nas suas rotas, e o usuário continua recebendo a mesma SPA.
//
// Roda como `postbuild`. A fonte dos textos é src/seo/public-routes.json, a
// mesma que o <Seo> e o gen-sitemap usam, então o que o WhatsApp mostra nunca
// divirge do que a página diz.
// ============================================================
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import {
  DECLARACAO,
  IDIOMAS_SERVIDOS,
  exigirTraducoes,
  aplicarJsonLdNoHtml,
  rotaNoIdioma,
  toAbsolute,
} from "./seo-por-idioma.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_IMAGE = "/og/og-default.jpg";
const START = "<!-- seo:head:start -->";
const END = "<!-- seo:head:end -->";

/** Escapa o que quebraria um atributo HTML. Títulos têm acento (ok em UTF-8),
 *  mas aspas e & precisam virar entidade. */
export function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Monta o bloco de <head> de uma rota num idioma (padrão: português). Função
 *  pura, testada em src/seo/gen-route-heads.test.ts. Em espanhol usa o bloco
 *  `traducoes.es` e o caminho /es (lança se faltar a tradução); nos dois
 *  idiomas declara o hreflang recíproco, com x-default no português (#634). */
export function buildHeadBlock(route, idioma = "pt") {
  const naLingua = rotaNoIdioma(route, idioma);
  const title = escapeAttr(naLingua.title);
  const description = escapeAttr(naLingua.description);
  const canonical = escapeAttr(toAbsolute(naLingua.canonical));
  const image = escapeAttr(toAbsolute(naLingua.image ?? DEFAULT_IMAGE));

  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    ...naLingua.alternativas.map(
      (a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${escapeAttr(a.href)}" />`,
    ),
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ]
    .map((tag) => `    ${tag}`)
    .join("\n");
}

/** Troca o idioma do que fica FORA do bloco seo:head: o `<html lang>` e o
 *  `og:locale`. Lança se as tags sumirem do index.html, pra não publicar /es
 *  declarando português. */
export function aplicarIdiomaNoHtml(html, idioma) {
  const { htmlLang, ogLocale } = DECLARACAO[idioma];
  const LANG = /<html lang="[^"]*"/;
  const LOCALE = /<meta property="og:locale" content="[^"]*" \/>/;
  if (!LANG.test(html) || !LOCALE.test(html)) {
    throw new Error(
      `[gen-route-heads] <html lang> ou og:locale não encontrados no index.html. ` +
        `Sem eles não é possível gerar o HTML em "${idioma}".`,
    );
  }
  return html
    .replace(LANG, `<html lang="${htmlLang}"`)
    .replace(LOCALE, `<meta property="og:locale" content="${ogLocale}" />`);
}

/** Troca o conteúdo entre os marcadores. Lança se os marcadores sumirem, pra
 *  falhar o build em vez de publicar silenciosamente o head errado. */
export function replaceHeadBlock(html, headBlock) {
  const startIdx = html.indexOf(START);
  const endIdx = html.indexOf(END);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(
      `[gen-route-heads] marcadores ${START} / ${END} não encontrados no index.html. ` +
        `Sem eles não é possível gerar o <head> por rota.`,
    );
  }
  return (
    html.slice(0, startIdx + START.length) +
    "\n" +
    headBlock +
    "\n    " +
    html.slice(endIdx)
  );
}

// ── execução ────────────────────────────────────────────────
// Só quando rodado como script (postbuild). Importar o módulo (os testes
// importam) não pode ler nem regravar o dist/: depois do pre-render, isso
// apagaria o conteúdo gravado nos shells (#638).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) gerar();

function gerar() {
const routes = JSON.parse(
  readFileSync(join(ROOT, "src", "seo", "public-routes.json"), "utf8"),
);
const indexPath = join(ROOT, "dist", "index.html");
const indexHtml = readFileSync(indexPath, "utf8");
// Rodar de novo depois do pre-render copiaria a landing para todos os shells.
// O molde tem de ser o index.html que o Vite acabou de gerar (#638).
if (indexHtml.includes("data-pre-render=")) {
  throw new Error(
    "[gen-route-heads] dist/index.html já passou pelo pre-render. Rode o build inteiro de novo.",
  );
}

// Rota pública sem traducoes.es derruba o build aqui, antes de gravar nada.
exigirTraducoes(routes);

// Cada rota sai uma vez por idioma: /futebol e /es/futebol (#634).
const shells = routes.flatMap((route) =>
  IDIOMAS_SERVIDOS.map((idioma) => ({ route, idioma })),
);
let written = 0;

for (const { route, idioma } of shells) {
  const html = replaceHeadBlock(
    aplicarJsonLdNoHtml(aplicarIdiomaNoHtml(indexHtml, idioma), idioma),
    buildHeadBlock(route, idioma),
  );
  // A raiz "/" em português é o próprio dist/index.html: regravamos no lugar,
  // só para ganhar o hreflang. A raiz em espanhol vira dist/es(.html).
  if (route.path === "/" && idioma === IDIOMAS_SERVIDOS[0]) {
    writeFileSync(indexPath, html, "utf8");
    continue;
  }
  const segments = rotaNoIdioma(route, idioma).path.split("/").filter(Boolean);
  const parentDir = join(ROOT, "dist", ...segments.slice(0, -1));
  const leaf = segments[segments.length - 1];

  // Só a forma SEM barra: dist/futebol.html atende /futebol. A forma com barra
  // (dist/futebol/index.html) saiu na #639: o vercel.json tem
  // `trailingSlash: false`, então /futebol/ responde 308 para /futebol (com a
  // query string) antes de chegar a arquivo nenhum. Manter as duas era servir
  // a mesma página em duas URLs, que é o que o Google trata como duplicada.
  mkdirSync(parentDir, { recursive: true });
  writeFileSync(join(parentDir, `${leaf}.html`), html, "utf8");
  written += 1;
}

console.log(
  `[gen-route-heads] ${written} shells (${IDIOMAS_SERVIDOS.join(" + ")}, <rota>.html) em dist/, + a raiz no index.html`,
);
}
