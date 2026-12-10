import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ARQUIVO_DO_FALLBACK,
  ROTAS_PRE_RENDERIZADAS,
  arquivoDoShell,
  deveBloquear,
  gravarNoShell,
  scriptDoVeu,
} from "../../scripts/pre-render.mjs";
import publicRoutes from "./public-routes.json";
import { PRE_CARGA_DAS_PAGINAS } from "@/paginas-pre-renderizadas";
import { idiomaInicial } from "@/i18n/idioma-inicial";
import { CHAVE_DE_SESSAO, temSessaoGuardada } from "@/lib/sessao-guardada";

const SHELL = `<!doctype html>
<html lang="pt-BR">
  <head>
    <title>x</title>
  </head>
  <body>
    <div id="root">
      <noscript>
        <div style="padding:40px"><h1>Smart Betting</h1></div>
      </noscript>
    </div>
  </body>
</html>`;

describe("pre-render: quais páginas", () => {
  it("são as de divulgação, e ficam fora as que têm dado do dia", () => {
    expect(ROTAS_PRE_RENDERIZADAS).toEqual([
      "/",
      "/futebol/comecar",
      "/nba",
      "/betinho",
      "/planos",
      "/bolao",
      "/bolao/comecar",
      "/como-usar",
      "/privacidade",
    ]);
    expect(ROTAS_PRE_RENDERIZADAS).not.toContain("/futebol");
    for (const fora of ["/futebol/campeonato", "/futebol/time", "/futebol/jogo"]) {
      expect(ROTAS_PRE_RENDERIZADAS.some((r: string) => r.startsWith(fora))).toBe(false);
    }
  });

  it("cada uma tem shell gerado pelo gen-route-heads (está na tabela de rotas)", () => {
    const tabela = new Set((publicRoutes as Array<{ path: string }>).map((r) => r.path));
    for (const rota of ROTAS_PRE_RENDERIZADAS) expect(tabela.has(rota)).toBe(true);
  });

  it("cada uma sabe o que baixar antes de montar (main.tsx), e só elas", () => {
    expect(Object.keys(PRE_CARGA_DAS_PAGINAS).sort()).toEqual([...ROTAS_PRE_RENDERIZADAS].sort());
  });
});

describe("pre-render: arquivo do shell", () => {
  it("segue o gen-route-heads: raiz no index.html, o resto em <rota>.html", () => {
    expect(arquivoDoShell("/")).toBe("index.html");
    expect(arquivoDoShell("/es")).toBe("es.html");
    expect(arquivoDoShell("/futebol/comecar")).toBe("futebol/comecar.html");
    expect(arquivoDoShell("/es/futebol/comecar")).toBe("es/futebol/comecar.html");
  });
});

describe("pre-render: nada sai da máquina do build", () => {
  const local = "http://127.0.0.1:4321";
  it("só o servidor local passa", () => {
    expect(deveBloquear(`${local}/assets/index.js`, local)).toBe(false);
    expect(deveBloquear("data:image/png;base64,AAAA", local)).toBe(false);
  });
  it.each([
    "https://www.googletagmanager.com/gtm.js?id=GTM-X",
    "https://connect.facebook.net/en_US/fbevents.js",
    "https://www.facebook.com/tr?id=1&ev=PageView",
    "https://us.i.posthog.com/e/",
    "https://lavclmlvvfzkblrstojd.supabase.co/rest/v1/x",
    "https://api.stripe.com/v1/x",
    "http://127.0.0.1:54321/auth/v1/token",
  ])("bloqueia %s", (url) => {
    expect(deveBloquear(url, local)).toBe(true);
  });
});

describe("pre-render: gravar no shell", () => {
  const base = { conteudo: "<main><h1>Oi</h1></main>", areas: ["comum", "lp"] };

  it("põe o conteúdo no #root, marca a rota e as áreas, e põe o véu no <head>", () => {
    const html = gravarNoShell(SHELL, { ...base, caminho: "/futebol/comecar", idioma: "pt" });
    expect(html).toContain(
      '<div id="root" data-pre-render="/futebol/comecar" data-pre-render-areas="comum,lp"><main><h1>Oi</h1></main></div>',
    );
    expect(html).not.toContain("<noscript>");
    expect(html).toMatch(/<style>html\[data-pre-render-oculto\] #root\{visibility:hidden\}<\/style>\s*<script>.+<\/script>\s*<\/head>/);
  });

  it("a rota gravada é a portuguesa, que é a chave do main.tsx", () => {
    expect(gravarNoShell(SHELL, { ...base, caminho: "/es/nba", idioma: "es" })).toContain('data-pre-render="/nba"');
    expect(gravarNoShell(SHELL, { ...base, caminho: "/es", idioma: "es" })).toContain('data-pre-render="/"');
  });

  it("não interpreta `$` do conteúdo como padrão de troca", () => {
    const html = gravarNoShell(SHELL, { ...base, conteudo: "<p>R$ 29,90 $& $1</p>", caminho: "/planos", idioma: "pt" });
    expect(html).toContain("<p>R$ 29,90 $& $1</p>");
  });

  it("falha alto se o shell não tiver o #root ou já tiver sido gravado", () => {
    expect(() => gravarNoShell("<html><head></head><body></body></html>", { ...base, caminho: "/", idioma: "pt" })).toThrow(/root/);
    const uma = gravarNoShell(SHELL, { ...base, caminho: "/", idioma: "pt" });
    expect(() => gravarNoShell(uma, { ...base, caminho: "/", idioma: "pt" })).toThrow(/já foi/);
  });
});

/** Roda o script do véu com armazenamento e navegador falsos. */
function veuEsconde(idioma: "pt" | "es", guardado: Record<string, string>, idiomas: string[]): boolean {
  const atributos = new Set<string>();
  const chaves = Object.keys(guardado);
  const localStorage = {
    getItem: (k: string) => guardado[k] ?? null,
    key: (i: number) => chaves[i] ?? null,
    get length() {
      return chaves.length;
    },
  };
  const document = { documentElement: { setAttribute: (a: string) => atributos.add(a) } };
  const navigator = { languages: idiomas, language: idiomas[0] };
  new Function("window", "document", "navigator", scriptDoVeu(idioma))({ localStorage }, document, navigator);
  return atributos.has("data-pre-render-oculto");
}

describe("pre-render: o véu segue as mesmas regras do app", () => {
  const casos: Array<[string | null, string[]]> = [
    [null, ["pt-BR"]],
    [null, ["es-CO"]],
    [null, ["en-US", "es"]],
    [null, ["en-US"]],
    [null, []],
    ["pt", ["es-PE"]],
    ["es", ["pt-BR"]],
    ["ES", ["pt-BR"]],
    ["en", ["es-MX"]],
  ];

  it.each(casos)("página em português, escolha %s e navegador %j: esconde só se o app vai abrir em espanhol", (guardado, idiomas) => {
    const armazenado = guardado ? { "smartbetting.idioma": guardado } : {};
    expect(veuEsconde("pt", armazenado, idiomas)).toBe(idiomaInicial(guardado, idiomas) === "es");
  });

  it("página em espanhol não depende do idioma: a URL manda", () => {
    expect(veuEsconde("es", {}, ["pt-BR"])).toBe(false);
    expect(veuEsconde("es", { "smartbetting.idioma": "pt" }, ["pt-BR"])).toBe(false);
  });

  it("esconde para quem tem sessão guardada, com a mesma chave do sessao-guardada.ts", () => {
    const chave = "sb-lavclmlvvfzkblrstojd-auth-token";
    expect(CHAVE_DE_SESSAO.test(chave)).toBe(true);
    expect(veuEsconde("pt", { [chave]: "{}" }, ["pt-BR"])).toBe(true);
    expect(veuEsconde("es", { [chave]: "{}" }, ["es"])).toBe(true);
    expect(veuEsconde("pt", { "sb_onboarding_x_done": "1" }, ["pt-BR"])).toBe(false);
  });

  it("navegador que bloqueia o localStorage não quebra a página: mostra o HTML", () => {
    const quebrado = { get localStorage(): Storage { throw new Error("SecurityError"); } };
    const document = { documentElement: { setAttribute: () => { throw new Error("não devia esconder"); } } };
    expect(() =>
      new Function("window", "document", "navigator", scriptDoVeu("pt"))(quebrado, document, { languages: ["pt-BR"] }),
    ).not.toThrow();
  });
});

describe("sessao-guardada", () => {
  it("acha a chave da sessão do Supabase e ignora o resto", () => {
    const fazer = (chaves: string[]) =>
      ({ length: chaves.length, key: (i: number) => chaves[i] ?? null }) as unknown as Storage;
    expect(temSessaoGuardada(fazer(["sb-abc-auth-token"]))).toBe(true);
    expect(temSessaoGuardada(fazer(["smartbetting.idioma", "sb_onboarding_x_done"]))).toBe(false);
    expect(temSessaoGuardada(fazer([]))).toBe(false);
  });
});

describe("pre-render: o fallback da SPA fica limpo", () => {
  it("o vercel.json manda as rotas sem arquivo para o spa.html, não para a landing", () => {
    const vercel = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8"));
    // SEM o ".html": com `cleanUrls: true` a Vercel serve o arquivo em /spa, e
    // um rewrite para /spa.html não resolve. Foi assim que TODA rota fora do
    // pre-render (/lp/*, /futebol/assinar...) passou a dar 404 no staging.
    expect(vercel.cleanUrls).toBe(true);
    expect(vercel.rewrites).toEqual([
      { source: "/(.*)", destination: `/${ARQUIVO_DO_FALLBACK.replace(/.html$/, "")}` },
    ]);
  });

  // Depois do build (o CI roda os testes depois dele): o que foi gravado.
  const dist = join(process.cwd(), "dist");
  it.skipIf(!existsSync(join(dist, ARQUIVO_DO_FALLBACK)))("no dist, só as páginas de divulgação têm conteúdo no #root", () => {
    const ler = (arquivo: string) => readFileSync(join(dist, arquivo), "utf8");
    expect(ler(ARQUIVO_DO_FALLBACK)).not.toContain("data-pre-render=");
    expect(ler("futebol.html")).not.toContain("data-pre-render=");
    expect(ler("es/futebol.html")).not.toContain("data-pre-render=");
    for (const rota of ROTAS_PRE_RENDERIZADAS) {
      for (const caminho of [rota, rota === "/" ? "/es" : `/es${rota}`]) {
        expect(ler(arquivoDoShell(caminho)), caminho).toContain(`data-pre-render="${rota}"`);
      }
    }
  });
});
