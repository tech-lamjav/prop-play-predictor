import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { planosJsonLd, type PlanoPago, type PrecoEmReal } from "./planos-jsonld";
import { jsonLdNoIdioma, webSiteSchema, faqPageSchema } from "@/lib/structured-data";
import { ROTAS_PUBLICAS, imagemDaRota } from "@/components/Seo";
import {
  aplicarJsonLdNoHtml,
  jsonLdDoSite,
  rotaNoIdioma,
} from "../../scripts/seo-por-idioma.mjs";

// ============================================================================
// Dados estruturados e imagem do card por idioma (#635).
// O que se confere é o que o robô recebe: o JSON-LD e a imagem de cada versão.
// ============================================================================

const PRECOS_EM_REAL: Record<PlanoPago, PrecoEmReal> = {
  entrada: { mensal: "14.90", anual: "143" },
  essencial: { mensal: "39.90", anual: "383" },
  completo: { mensal: "89.90", anual: "863" },
};
const URL_PT = "https://www.smartbetting.app/planos";
const URL_ES = "https://www.smartbetting.app/es/planos";

type Oferta = { price: string; priceCurrency: string; name?: string; url: string };
type Produto = { name: string; offers: Oferta | Oferta[] };
const ofertas = (ld: { itemListElement: Produto[] }) =>
  ld.itemListElement.flatMap((p) => (Array.isArray(p.offers) ? p.offers : [p.offers]));

describe("JSON-LD de /planos", () => {
  it("em espanhol declara os preços em peso da configuração, só no mensal", () => {
    const ld = planosJsonLd({
      idioma: "es",
      url: URL_ES,
      precosEmReal: PRECOS_EM_REAL,
      precosEmPeso: { entrada: 16900, essencial: 42900 },
    });
    expect(ld.inLanguage).toBe("es");
    const nomes = ld.itemListElement.map((p) => p.name);
    expect(nomes).toEqual(["Smart Betting Gratis", "Smart Betting Entrada", "Smart Betting Esencial"]);
    const pagas = ofertas(ld).filter((o) => o.price !== "0");
    expect(pagas.map((o) => [o.price, o.priceCurrency])).toEqual([
      ["16900", "COP"],
      ["42900", "COP"],
    ]);
    // Nenhuma oferta em real e nenhuma apontando para a URL em português.
    expect(ofertas(ld).every((o) => o.priceCurrency === "COP" && o.url === URL_ES)).toBe(true);
  });

  it("sem VITE_PRECO_COP_*, a oferta paga sai do espanhol e não aparece real", () => {
    const ld = planosJsonLd({
      idioma: "es",
      url: URL_ES,
      precosEmReal: PRECOS_EM_REAL,
      precosEmPeso: { entrada: null, essencial: null },
    });
    expect(ofertas(ld).filter((o) => o.price !== "0")).toEqual([]);
    expect(JSON.stringify(ld)).not.toMatch(/BRL/);
  });

  it("plano com preço em peso parcial: só ele entra", () => {
    const ld = planosJsonLd({
      idioma: "es",
      url: URL_ES,
      precosEmReal: PRECOS_EM_REAL,
      precosEmPeso: { entrada: null, essencial: 42900 },
    });
    expect(ld.itemListElement.map((p) => p.name)).toEqual([
      "Smart Betting Gratis",
      "Smart Betting Esencial",
    ]);
  });

  it("em português segue em real, mensal e anual, sem inLanguage novo", () => {
    const ld = planosJsonLd({
      idioma: "pt",
      url: URL_PT,
      precosEmReal: PRECOS_EM_REAL,
      precosEmPeso: { entrada: 16900, essencial: 42900 },
    });
    expect(ld).not.toHaveProperty("inLanguage");
    expect(ld.itemListElement).toHaveLength(4);
    expect(ofertas(ld).every((o) => o.priceCurrency === "BRL")).toBe(true);
    const essencial = ld.itemListElement.find((p) => p.name === "Smart Betting Essencial")!;
    expect(essencial.offers).toEqual([
      { "@type": "Offer", name: "Mensal", price: "39.90", priceCurrency: "BRL", url: URL_PT },
      { "@type": "Offer", name: "Anual", price: "383", priceCurrency: "BRL", url: URL_PT },
    ]);
  });
});

describe("inLanguage do JSON-LD das páginas", () => {
  it("em espanhol todo schema declara es; o português não muda", () => {
    const faq = faqPageSchema([{ q: "¿Qué es?", a: "Una herramienta." }]);
    expect(jsonLdNoIdioma(faq, "es")).toMatchObject({ "@type": "FAQPage", inLanguage: "es" });
    expect(jsonLdNoIdioma(faq, "pt")).toBe(faq);
    // O WebSite em português declara pt-BR; no espanhol é sobrescrito.
    expect(jsonLdNoIdioma(webSiteSchema(), "es").inLanguage).toBe("es");
    expect(webSiteSchema("es")).toMatchObject({ inLanguage: "es", url: "https://www.smartbetting.app/es" });
    expect(webSiteSchema()).toMatchObject({ inLanguage: "pt-BR", url: "https://www.smartbetting.app" });
  });
});

describe("JSON-LD do site no HTML servido", () => {
  const indexHtml = readFileSync(join(process.cwd(), "index.html"), "utf8");
  const blocosLd = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    );

  it("o português do index.html é exatamente o jsonLdDoSite('pt')", () => {
    expect(blocosLd(indexHtml)).toEqual(jsonLdDoSite("pt"));
    // E o português servido sai como está escrito.
    expect(aplicarJsonLdNoHtml(indexHtml, "pt")).toBe(indexHtml);
  });

  it("em espanhol, organização e aplicação declaram es e nada em real", () => {
    const html = aplicarJsonLdNoHtml(indexHtml, "es");
    const blocos = blocosLd(html);
    expect(blocos.map((b) => b["@type"])).toEqual(["Organization", "WebApplication"]);
    expect(blocos.every((b) => b.inLanguage === "es")).toBe(true);
    // (o <html lang> é trocado à parte, por aplicarIdiomaNoHtml)
    expect(JSON.stringify(blocos)).not.toMatch(/BRL|pt-BR/);
    expect(blocos[1].offers.priceCurrency).toBe("COP");
  });

  it("falha alto se os marcadores do JSON-LD sumirem", () => {
    expect(() => aplicarJsonLdNoHtml("<html></html>", "es")).toThrow(/seo:jsonld/);
  });
});

describe("imagem do card por idioma", () => {
  const futebol = ROTAS_PUBLICAS.find((r) => r.path === "/futebol")!;

  it("no <Seo>: imagem em espanhol > imagem da rota > card da marca; a prop explícita vence", () => {
    expect(imagemDaRota(futebol, "es")).toBe("/og/og-futebol-es.jpg");
    expect(imagemDaRota(futebol, "pt")).toBe("/og/og-futebol.jpg");
    const semEs = { ...futebol, traducoes: { es: { title: "t", description: "d" } } };
    expect(imagemDaRota(semEs, "es")).toBe("/og/og-futebol.jpg");
    expect(imagemDaRota(undefined, "es")).toMatch(/og-default\.jpg$/);
    expect(imagemDaRota(futebol, "es", "/og/outra.jpg")).toBe("/og/outra.jpg");
  });

  it("o <Seo> e o HTML servido escolhem a mesma imagem em cada idioma", () => {
    for (const rota of ROTAS_PUBLICAS) {
      for (const idioma of ["pt", "es"] as const) {
        const servida = rotaNoIdioma(rota, idioma).image ?? imagemDaRota(undefined, idioma);
        expect(imagemDaRota(rota, idioma), `${rota.path} · ${idioma}`).toMatch(
          new RegExp(`${servida.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
        );
      }
    }
  });

  it("toda rota tem imagem em espanhol, e o arquivo existe em public/", () => {
    for (const rota of ROTAS_PUBLICAS) {
      const img = rota.traducoes?.es?.image;
      expect(img, rota.path).toMatch(/^\/og\/og-[a-z]+-es\.jpg$/);
      expect(existsSync(join(process.cwd(), "public", img!)), img).toBe(true);
    }
  });

  it("a imagem em espanhol segue a da rota em português", () => {
    for (const rota of ROTAS_PUBLICAS) {
      if (!rota.image) continue;
      expect(rota.traducoes!.es!.image, rota.path).toBe(rota.image.replace(/\.jpg$/, "-es.jpg"));
    }
  });
});
