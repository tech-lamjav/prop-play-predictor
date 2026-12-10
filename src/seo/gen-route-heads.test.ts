import { describe, it, expect } from "vitest";
import {
  escapeAttr,
  buildHeadBlock,
  replaceHeadBlock,
  aplicarIdiomaNoHtml,
} from "../../scripts/gen-route-heads.mjs";
import {
  DECLARACAO,
  alternativas,
  exigirTraducoes,
} from "../../scripts/seo-por-idioma.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import publicRoutes from "./public-routes.json";
import {
  ROTAS_PUBLICAS,
  alternativasDeIdioma,
  OG_LOCALE,
  HREFLANG,
} from "@/components/Seo";
import { IDIOMAS, IDIOMA_DE_REFERENCIA } from "@/i18n/idiomas";

describe("gen-route-heads", () => {
  it("escapa o que quebraria um atributo HTML, e preserva acento", () => {
    expect(escapeAttr('Aspas "duplas" & <tag>')).toBe(
      "Aspas &quot;duplas&quot; &amp; &lt;tag&gt;",
    );
    // Acento é válido em UTF-8: não deve virar entidade.
    expect(escapeAttr("Análise de Prop Bets")).toBe("Análise de Prop Bets");
  });

  it("monta o head com canonical e imagem absolutos", () => {
    const block = buildHeadBlock({
      path: "/futebol",
      title: "Futebol Hoje",
      description: "Oportunidades do dia.",
      image: "/og/og-futebol.jpg",
    });
    expect(block).toContain("<title>Futebol Hoje</title>");
    expect(block).toContain(
      '<link rel="canonical" href="https://www.smartbetting.app/futebol" />',
    );
    expect(block).toContain(
      '<meta property="og:image" content="https://www.smartbetting.app/og/og-futebol.jpg" />',
    );
    expect(block).toContain('<meta name="twitter:image"');
  });

  it("usa o card da marca quando a rota não tem imagem própria", () => {
    const block = buildHeadBlock({
      path: "/como-usar",
      title: "Como usar",
      description: "Guia.",
    });
    expect(block).toContain("/og/og-default.jpg");
  });

  it("respeita o canonical alternativo (caso /termos → /privacidade)", () => {
    const termos = publicRoutes.find((r) => r.path === "/termos");
    const block = buildHeadBlock(termos!);
    expect(block).toContain(
      '<link rel="canonical" href="https://www.smartbetting.app/privacidade" />',
    );
  });

  it("substitui só o miolo entre os marcadores", () => {
    const html = [
      "<head>",
      "  <!-- seo:head:start -->",
      "  <title>antigo</title>",
      "  <!-- seo:head:end -->",
      '  <meta name="author" content="Smart Betting" />',
      "</head>",
    ].join("\n");
    const out = replaceHeadBlock(html, "    <title>novo</title>");
    expect(out).toContain("<title>novo</title>");
    expect(out).not.toContain("<title>antigo</title>");
    // O que está fora dos marcadores sobrevive.
    expect(out).toContain('<meta name="author" content="Smart Betting" />');
  });

  it("falha alto se os marcadores desaparecerem do index.html", () => {
    expect(() => replaceHeadBlock("<head></head>", "x")).toThrow(
      /marcadores/,
    );
  });

  it("toda rota da tabela tem title, description e dados de sitemap coerentes", () => {
    for (const route of publicRoutes) {
      expect(route.path.startsWith("/"), route.path).toBe(true);
      expect(route.title?.length, route.path).toBeGreaterThan(10);
      expect(route.description?.length, route.path).toBeGreaterThan(30);
      // `sitemap: false` é intencional; se for objeto, precisa dos 3 campos.
      if (route.sitemap && typeof route.sitemap === "object") {
        expect(route.sitemap.changefreq, route.path).toBeTruthy();
        expect(route.sitemap.priority, route.path).toBeTruthy();
        expect(route.sitemap.lastmod, route.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("não usa travessão nos títulos (regra de copy do produto)", () => {
    for (const route of publicRoutes) {
      expect(route.title, route.path).not.toContain("—");
      expect(route.description, route.path).not.toContain("—");
    }
  });
});

// ============================================================================
// O título da aba fala o idioma ativo (#532)
// ============================================================================
// Mesma espécie da guarda de paridade dos catálogos (src/i18n): o título da aba
// e a descrição do card são texto que a PESSOA lê, e uma rota sem a copy do
// idioma ativo abre em português no meio de uma tela em espanhol. Sem isto, a
// falha aparece na aba do visitante, não no CI.
//
// Desde a #633/#634 cada rota tem uma URL por idioma (/futebol e /es/futebol),
// e o build também falha sem esta copy (ver "HTML servido em espanhol" abaixo).
// ============================================================================
describe("a copy de <head> existe em todo idioma da matriz", () => {
  const outros = IDIOMAS.filter((i) => i !== IDIOMA_DE_REFERENCIA);

  it("a matriz tem idioma além do de referência", () => {
    // Sem isto os testes abaixo passariam por vacuidade se a matriz encolhesse.
    expect(outros.length).toBeGreaterThan(0);
  });

  for (const idioma of outros) {
    it(`idioma "${idioma}"`, () => {
      for (const rota of ROTAS_PUBLICAS) {
        const traduzido = rota.traducoes?.[idioma];
        expect(traduzido, `${rota.path}: falta a copy em "${idioma}"`).toBeDefined();
        expect(
          traduzido!.title.length,
          `${rota.path} · ${idioma}: título curto demais`,
        ).toBeGreaterThan(10);
        expect(
          traduzido!.description.length,
          `${rota.path} · ${idioma}: descrição curta demais`,
        ).toBeGreaterThan(30);
        // A mesma regra de copy do idioma de referência vale aqui.
        expect(traduzido!.title, `${rota.path} · ${idioma}`).not.toContain("—");
        expect(traduzido!.description, `${rota.path} · ${idioma}`).not.toContain("—");
        // Tradução IGUAL ao português é tradução que não aconteceu.
        expect(traduzido!.title, `${rota.path} · ${idioma}: título não traduzido`).not.toBe(
          rota.title,
        );
      }
    });
  }
});

// ============================================================================
// HTML servido em espanhol, hreflang e canonical por idioma (#634)
// ============================================================================
// O que o robô e o card de compartilhamento recebem em cada URL: o título, o
// lang, o og:locale e as alternativas. Cada versão canonicaliza para si mesma.
// ============================================================================
describe("HTML servido nos dois idiomas", () => {
  const futebol = publicRoutes.find((r) => r.path === "/futebol")!;
  const raiz = publicRoutes.find((r) => r.path === "/")!;
  const termos = publicRoutes.find((r) => r.path === "/termos")!;
  const SITE = "https://www.smartbetting.app";

  const hreflangs = (path: string) => [
    `<link rel="alternate" hreflang="pt-BR" href="${SITE}${path}" />`,
    `<link rel="alternate" hreflang="es" href="${SITE}${path === "/" ? "/es" : `/es${path}`}" />`,
    `<link rel="alternate" hreflang="x-default" href="${SITE}${path}" />`,
  ];

  it("em espanhol usa traducoes.es e o canonical /es", () => {
    const block = buildHeadBlock(futebol, "es");
    expect(block).toContain(`<title>${escapeAttr(futebol.traducoes.es.title)}</title>`);
    expect(block).toContain(escapeAttr(futebol.traducoes.es.description));
    expect(block).not.toContain(escapeAttr(futebol.title));
    expect(block).toContain(`<link rel="canonical" href="${SITE}/es/futebol" />`);
    expect(block).toContain(`<meta property="og:url" content="${SITE}/es/futebol" />`);
  });

  it("em português segue o título e o canonical sem prefixo", () => {
    const block = buildHeadBlock(futebol, "pt");
    expect(block).toContain(`<title>${escapeAttr(futebol.title)}</title>`);
    expect(block).toContain(`<link rel="canonical" href="${SITE}/futebol" />`);
  });

  it("as duas versões declaram o mesmo hreflang recíproco, com x-default no português", () => {
    for (const idioma of ["pt", "es"] as const) {
      const block = buildHeadBlock(futebol, idioma);
      for (const tag of hreflangs("/futebol")) expect(block, idioma).toContain(tag);
    }
  });

  it("a raiz em espanhol é /es", () => {
    const block = buildHeadBlock(raiz, "es");
    expect(block).toContain(`<link rel="canonical" href="${SITE}/es" />`);
    for (const tag of hreflangs("/")) expect(block).toContain(tag);
  });

  it("/termos canonicaliza para /privacidade no MESMO idioma", () => {
    expect(buildHeadBlock(termos, "pt")).toContain(
      `<link rel="canonical" href="${SITE}/privacidade" />`,
    );
    const es = buildHeadBlock(termos, "es");
    expect(es).toContain(`<link rel="canonical" href="${SITE}/es/privacidade" />`);
    for (const tag of hreflangs("/privacidade")) expect(es).toContain(tag);
  });

  it("nenhum canonical aponta para a outra língua", () => {
    for (const route of publicRoutes) {
      const pt = buildHeadBlock(route, "pt").match(/rel="canonical" href="([^"]+)"/)![1];
      const es = buildHeadBlock(route, "es").match(/rel="canonical" href="([^"]+)"/)![1];
      expect(pt, route.path).not.toMatch(/\/es(\/|$)/);
      expect(es, route.path).toMatch(new RegExp(`^${SITE}/es(/|$)`));
    }
  });

  it("nenhum canonical ou hreflang termina com barra, inclusive /es", () => {
    for (const route of publicRoutes) {
      for (const idioma of ["pt", "es"] as const) {
        const hrefs = [...buildHeadBlock(route, idioma).matchAll(/<link [^>]*href="([^"]+)"/g)].map(
          (m) => m[1],
        );
        for (const href of hrefs) {
          if (href === `${SITE}/`) continue; // a raiz do domínio é a única com barra
          expect(href, `${route.path} · ${idioma}`).not.toMatch(/\/$/);
        }
      }
    }
  });

  it("com imagem em espanhol, o card de /es usa ela; o português segue com a dele", () => {
    expect(buildHeadBlock(futebol, "es")).toContain(
      `<meta property="og:image" content="${SITE}/og/og-futebol-es.jpg" />`,
    );
    expect(buildHeadBlock(futebol, "pt")).toContain(
      `<meta property="og:image" content="${SITE}/og/og-futebol.jpg" />`,
    );
  });

  it("sem imagem em espanhol, o card cai na imagem do português", () => {
    const semImagemEs = {
      ...futebol,
      traducoes: { es: { title: futebol.traducoes.es.title, description: futebol.traducoes.es.description } },
    };
    expect(buildHeadBlock(semImagemEs, "es")).toContain(`${SITE}/og/og-futebol.jpg`);
  });

  it("rota pública sem traducoes.es faz o build falhar", () => {
    const semTraducao = { path: "/nova", title: "Página nova do site", description: "x".repeat(40) };
    expect(() => buildHeadBlock(semTraducao, "es")).toThrow(/traducoes\.es/);
    expect(() => exigirTraducoes([...publicRoutes, semTraducao])).toThrow(/\/nova/);
    expect(() => exigirTraducoes(publicRoutes)).not.toThrow();
  });

  it("o HTML em espanhol declara lang es-419 e og:locale es_LA; o português fica pt-BR/pt_BR", () => {
    const html = [
      '<html lang="pt-BR">',
      "<head>",
      '    <meta property="og:locale" content="pt_BR" />',
      "</head>",
    ].join("\n");
    const es = aplicarIdiomaNoHtml(html, "es");
    expect(es).toContain('<html lang="es-419">');
    expect(es).toContain('<meta property="og:locale" content="es_LA" />');
    expect(es).not.toContain("pt_BR");
    const pt = aplicarIdiomaNoHtml(html, "pt");
    expect(pt).toContain('<html lang="pt-BR">');
    expect(pt).toContain('<meta property="og:locale" content="pt_BR" />');
  });

  it("o index.html de verdade tem as tags que o espanhol troca", () => {
    const index = readFileSync(join(process.cwd(), "index.html"), "utf8");
    expect(() => aplicarIdiomaNoHtml(index, "es")).not.toThrow();
  });

  it("falha alto se o index.html perder o lang ou o og:locale", () => {
    expect(() => aplicarIdiomaNoHtml("<html><head></head></html>", "es")).toThrow(/og:locale/);
  });
});

// ============================================================================
// O <Seo> declara as mesmas alternativas que o HTML servido (#634)
// ============================================================================
describe("hreflang do <Seo>", () => {
  it("toda rota pública tem as alternativas pt-BR, es e x-default, iguais às do HTML servido", () => {
    for (const rota of ROTAS_PUBLICAS) {
      const canonico = rota.canonical ?? rota.path;
      expect(alternativasDeIdioma(canonico), rota.path).toEqual(alternativas(canonico));
      expect(alternativasDeIdioma(canonico).map((a) => a.hreflang), rota.path).toEqual([
        "pt-BR",
        "es",
        "x-default",
      ]);
    }
  });

  it("tela interna não ganha hreflang", () => {
    expect(alternativasDeIdioma("/auth")).toEqual([]);
    expect(alternativasDeIdioma("/dashboard")).toEqual([]);
  });

  it("o og:locale de cada idioma bate com o do HTML servido", () => {
    for (const idioma of IDIOMAS) {
      expect(OG_LOCALE[idioma]).toBe(DECLARACAO[idioma].ogLocale);
      expect(HREFLANG[idioma]).toBe(DECLARACAO[idioma].hreflang);
    }
  });
});
