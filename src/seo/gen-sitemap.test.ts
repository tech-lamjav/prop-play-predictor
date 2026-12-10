import { describe, it, expect } from "vitest";
import { buildSitemapXml } from "../../scripts/seo-por-idioma.mjs";
import publicRoutes from "./public-routes.json";

// ============================================================================
// Sitemap nos dois idiomas (#634)
// ============================================================================
// O que o Google recebe: as duas URLs de cada rota indexável, cada uma com os
// alternates xhtml:link das duas línguas e o x-default no português.
// ============================================================================
const SITE = "https://www.smartbetting.app";
const xml = buildSitemapXml(publicRoutes);

/** O bloco <url> cujo <loc> é exatamente `loc`. */
function blocoDe(loc: string): string | undefined {
  return xml
    .split("<url>")
    .slice(1)
    .find((b) => b.includes(`<loc>${SITE}${loc}</loc>`));
}

describe("sitemap nos dois idiomas", () => {
  const indexadas = publicRoutes.filter((r) => r.sitemap);

  it("declara o namespace xhtml dos alternates", () => {
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });

  it("lista as duas URLs de cada rota indexável", () => {
    expect(xml.match(/<url>/g)?.length).toBe(indexadas.length * 2);
    for (const r of indexadas) {
      const es = r.path === "/" ? "/es" : `/es${r.path}`;
      expect(blocoDe(r.path), r.path).toBeDefined();
      expect(blocoDe(es), es).toBeDefined();
    }
  });

  it("cada URL traz os alternates pt-BR, es e x-default, recíprocos", () => {
    for (const loc of ["/futebol", "/es/futebol"]) {
      const bloco = blocoDe(loc)!;
      expect(bloco).toContain(
        `<xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE}/futebol" />`,
      );
      expect(bloco).toContain(
        `<xhtml:link rel="alternate" hreflang="es" href="${SITE}/es/futebol" />`,
      );
      expect(bloco).toContain(
        `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/futebol" />`,
      );
    }
  });

  it("a raiz em espanhol é /es", () => {
    expect(blocoDe("/es")).toContain(
      `<xhtml:link rel="alternate" hreflang="es" href="${SITE}/es" />`,
    );
  });

  it("rota com sitemap: false fica fora nos dois idiomas", () => {
    const fora = publicRoutes.filter((r) => r.sitemap === false);
    expect(fora.length).toBeGreaterThan(0);
    for (const r of fora) {
      expect(xml).not.toContain(`<loc>${SITE}${r.path}</loc>`);
      expect(xml).not.toContain(`<loc>${SITE}/es${r.path}</loc>`);
    }
  });

  it("as duas versões levam o lastmod, changefreq e priority da rota", () => {
    const futebol = publicRoutes.find((r) => r.path === "/futebol")!;
    const sitemap = futebol.sitemap as { lastmod: string; changefreq: string; priority: string };
    for (const loc of ["/futebol", "/es/futebol"]) {
      const bloco = blocoDe(loc)!;
      expect(bloco).toContain(`<lastmod>${sitemap.lastmod}</lastmod>`);
      expect(bloco).toContain(`<changefreq>${sitemap.changefreq}</changefreq>`);
      expect(bloco).toContain(`<priority>${sitemap.priority}</priority>`);
    }
  });

  it("o lastmod vem de outra fonte (o git) e a versão /es leva o mesmo da rota", () => {
    const porRota = (r: { path: string }) => (r.path === "/futebol" ? "2026-12-01" : "2026-11-30");
    const outro = buildSitemapXml(publicRoutes, porRota);
    const bloco = (loc: string) =>
      outro.split("<url>").find((b) => b.includes(`<loc>${SITE}${loc}</loc>`))!;
    expect(bloco("/futebol")).toContain("<lastmod>2026-12-01</lastmod>");
    expect(bloco("/es/futebol")).toContain("<lastmod>2026-12-01</lastmod>");
  });

  it("nenhuma URL termina com barra (trailingSlash: false), inclusive /es", () => {
    const urls = [...xml.matchAll(/(?:<loc>|href=")(https:[^<"]+)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      if (url === `${SITE}/`) continue; // a raiz do domínio é a única com barra
      expect(url).not.toMatch(/\/$/);
    }
    expect(xml).not.toContain(`${SITE}/es/<`);
    expect(xml).not.toContain(`${SITE}/es/"`);
  });

  it("rota indexável sem traducoes.es faz o build falhar", () => {
    const semTraducao = {
      path: "/nova",
      title: "Página nova",
      description: "Descrição da página nova",
      sitemap: { changefreq: "weekly", priority: "0.5", lastmod: "2026-12-10" },
    };
    expect(() => buildSitemapXml([...publicRoutes, semTraducao])).toThrow(/traducoes\.es/);
  });
});
