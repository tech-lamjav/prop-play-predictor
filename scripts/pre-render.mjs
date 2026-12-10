// ============================================================
// pre-render.mjs — grava o conteúdo das páginas de divulgação no HTML (#638).
//
// O PROBLEMA: o site é uma SPA. O gen-route-heads já põe o <head> certo em cada
// rota, mas o <body> chega com o #root vazio. Robô que não roda JavaScript
// (Bing, buscas por IA) lê uma página sem texto.
//
// A SOLUÇÃO: no fim do build, DEPOIS do gen-route-heads, abrir cada página de
// divulgação num navegador sem tela, servido de dist/ por um servidor local, e
// gravar o HTML do #root no shell daquela rota (dist/<rota>.html e
// dist/es/<rota>.html). A aplicação continua montando do zero com createRoot.
//
// O QUE FICA FORA: /futebol e as páginas de campeonato, time e jogo. O
// conteúdo delas muda todo dia, e uma foto do build ficaria velha.
//
// SEM EFEITO COLATERAL: durante a captura, toda requisição que não é para o
// servidor local é ABORTADA: GTM, Meta Pixel, PostHog, Supabase, Stripe,
// fontes. Nada sai da máquina do build. A página é capturada como a vê um
// visitante deslogado.
//
// SEM TROCA NA TELA: o HTML pronto só aparece para quem bate com a captura
// (deslogado e no idioma da URL). Para os outros, um véu no <head> esconde o
// #root até o primeiro desenho do React, que é o que acontece hoje. Ver
// `scriptDoVeu` e src/main.tsx.
//
// Falha de qualquer rota DERRUBA o build: melhor não publicar do que publicar
// uma página vazia achando que tem conteúdo.
//
// O NAVEGADOR: na Vercel (Amazon Linux 2023) e no CI (Ubuntu) usa o Chromium
// do pacote @sparticuz/chromium, que traz as bibliotecas de sistema junto e
// não precisa de root nem de `dnf`. Fora do Linux usa o Chromium do Playwright
// (`npx playwright-core install chromium-headless-shell`) ou o executável em
// PRE_RENDER_CHROMIUM.
// ============================================================
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { IDIOMAS_SERVIDOS, caminhoNoIdioma } from "./seo-por-idioma.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
/** O shell vazio que atende toda rota sem arquivo (rewrite do vercel.json). */
export const ARQUIVO_DO_FALLBACK = "spa.html";

/** As páginas de divulgação, em português (o /es sai de cada uma). Cada uma
 *  precisa de entrada em PRE_CARGA_DAS_PAGINAS (src/paginas-pre-renderizadas.ts). */
export const ROTAS_PRE_RENDERIZADAS = [
  "/",
  "/futebol/comecar",
  "/nba",
  "/betinho",
  "/planos",
  "/bolao",
  "/bolao/comecar",
  "/como-usar",
  "/privacidade",
];

/** Onde o gen-route-heads grava o shell de um caminho: `/` é o index.html,
 *  `/es` é es.html, `/futebol/comecar` é futebol/comecar.html. */
export function arquivoDoShell(caminho) {
  if (caminho === "/") return "index.html";
  const segmentos = caminho.split("/").filter(Boolean);
  return `${segmentos.join("/")}.html`;
}

/** Só o servidor local passa. Tudo o mais (pixel, telemetria, API) é abortado. */
export function deveBloquear(url, origemLocal) {
  // data: e blob: não saem da máquina.
  if (/^(data|blob):/i.test(url)) return false;
  try {
    return new URL(url).origin !== origemLocal;
  } catch {
    return true;
  }
}

const VEU_CSS = "html[data-pre-render-oculto] #root{visibility:hidden}";

/**
 * O script do véu, que roda no <head> ANTES de o corpo ser pintado. Esconde o
 * #root se a visita não bate com a captura:
 *  - há sessão do Supabase guardada (a página pode desenhar outra coisa para
 *    quem está logado; ex.: /bolao vira o painel). Mesma regra de
 *    src/lib/sessao-guardada.ts;
 *  - a página é em português e a visita vai virar espanhol (escolha guardada
 *    ou idioma do navegador). Mesma regra de src/i18n/idioma-inicial.ts; o
 *    teste src/seo/pre-render.test.ts confere as duas lado a lado.
 * O main.tsx tira o véu no primeiro desenho do React.
 */
export function scriptDoVeu(idioma) {
  return (
    "(function(){try{var d=document.documentElement,s=window.localStorage,o=false;" +
    (idioma === "pt"
      ? "var q=null,g=String(s.getItem('smartbetting.idioma')||'').toLowerCase();" +
        "if(g==='pt'||g==='es')q=g;else{var n=navigator.languages||[navigator.language];" +
        "for(var i=0;i<n.length;i++){var b=String(n[i]||'').toLowerCase().split('-')[0];" +
        "if(b==='pt'||b==='es'){q=b;break}}}if(q==='es')o=true;"
      : "") +
    "for(var k=0;k<s.length;k++){if(/^sb-.+-auth-token$/.test(s.key(k)||'')){o=true;break}}" +
    "if(o)d.setAttribute('data-pre-render-oculto','')}catch(e){}})()"
  );
}

const ROOT_VAZIO = /<div id="root">[\s\S]*?<\/div>(\s*<\/body>)/;

/** Grava o conteúdo capturado no #root do shell e põe o véu no <head>. Lança
 *  se o shell não tiver o #root no formato esperado ou já tiver sido gravado. */
export function gravarNoShell(html, { conteudo, caminho, idioma, areas }) {
  if (html.includes("data-pre-render=")) {
    throw new Error(`[pre-render] o shell de ${caminho} já foi pré-renderizado.`);
  }
  if (!ROOT_VAZIO.test(html) || !html.includes("</head>")) {
    throw new Error(
      `[pre-render] <div id="root"> ou </head> não encontrados no shell de ${caminho}.`,
    );
  }
  // A rota gravada é sempre a portuguesa: é a chave do PRE_CARGA_DAS_PAGINAS.
  const rota = idioma === "pt" ? caminho : caminho.replace(/^\/es(?=\/|$)/, "") || "/";
  const veu = `    <style>${VEU_CSS}</style>\n    <script>${scriptDoVeu(idioma)}</script>\n  </head>`;
  return html
    .replace("</head>", veu)
    .replace(
      ROOT_VAZIO,
      // Função de troca: `$` no conteúdo da página não pode virar padrão.
      (_, fim) =>
        `<div id="root" data-pre-render="${rota}" data-pre-render-areas="${areas.join(",")}">${conteudo}</div>${fim}`,
    );
}

// ── servidor local de dist/ ─────────────────────────────────
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

/** Resolve como a Vercel com `cleanUrls`: arquivo, depois `<caminho>.html`,
 *  depois o index.html (o rewrite da SPA). */
function resolverArquivo(caminho) {
  if (caminho === "/") return join(DIST, "index.html");
  const limpo = normalize(decodeURIComponent(caminho)).replace(/^[\\/]+/, "");
  const alvo = join(DIST, limpo);
  if (!alvo.startsWith(DIST + sep) && alvo !== DIST) return join(DIST, "index.html");
  if (existsSync(alvo) && statSync(alvo).isFile()) return alvo;
  if (existsSync(`${alvo}.html`)) return `${alvo}.html`;
  const fallback = join(DIST, ARQUIVO_DO_FALLBACK);
  return existsSync(fallback) ? fallback : join(DIST, "index.html");
}

function servirDist() {
  const servidor = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://local");
    const arquivo = resolverArquivo(pathname);
    res.writeHead(200, {
      "content-type": TIPOS[extname(arquivo)] ?? "application/octet-stream",
    });
    res.end(readFileSync(arquivo));
  });
  return new Promise((resolve) => {
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = /** @type {import("node:net").AddressInfo} */ (servidor.address());
      resolve({ servidor, origem: `http://127.0.0.1:${port}` });
    });
  });
}

// ── navegador ───────────────────────────────────────────────
/** O mínimo para rodar como root num container sem GPU nem /dev/shm grande. */
export const ARGS_DO_CHROMIUM_NO_LINUX = [
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--font-render-hinting=none",
];

async function abrirNavegador() {
  const { chromium } = await import("playwright-core");
  if (process.env.PRE_RENDER_CHROMIUM) {
    return chromium.launch({ executablePath: process.env.PRE_RENDER_CHROMIUM });
  }
  if (process.platform === "linux") {
    // O @sparticuz/chromium só extrai as bibliotecas de sistema que traz junto
    // (nss, nspr...) quando acha que está num Lambda. A imagem de build da
    // Vercel é Amazon Linux 2023, a mesma base, e não tem essas bibliotecas.
    process.env.AWS_LAMBDA_JS_RUNTIME ??= "nodejs20.x";
    const { default: sparticuz } = await import("@sparticuz/chromium");
    return chromium.launch({
      executablePath: await sparticuz.executablePath(),
      // NÃO os `sparticuz.args`: eles são para Lambda e trazem
      // `--single-process`, que trava com várias páginas abertas ao mesmo
      // tempo, e `--disable-web-security`, que não queremos nem aqui.
      args: ARGS_DO_CHROMIUM_NO_LINUX,
    });
  }
  try {
    return await chromium.launch();
  } catch (erro) {
    throw new Error(
      "[pre-render] não achei o Chromium. Rode `npx playwright-core install chromium-headless-shell` " +
        "ou aponte PRE_RENDER_CHROMIUM para um Chrome/Chromium.\n" +
        String(erro),
    );
  }
}

const LOCALE = { pt: "pt-BR", es: "es-419" };
/** Quantas páginas abertas ao mesmo tempo. */
const PARALELO = Number(process.env.PRE_RENDER_PARALELO) || 4;
/** Limite por página (abrir, esperar, ler) e para o passo inteiro. Navegador
 *  travado não pode segurar o build até o limite da Vercel: falha antes. */
const LIMITE_POR_PAGINA_MS = 60_000;
const LIMITE_TOTAL_MS = 5 * 60_000;

function comLimite(promessa, ms, oQue) {
  let relogio;
  const estouro = new Promise((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new Error(`${oQue} passou de ${ms / 1000}s`)), ms);
  });
  return Promise.race([promessa, estouro]).finally(() => clearTimeout(relogio));
}

/** Contexto limpo (sem sessão, sem cookie) que só fala com o servidor local. */
async function novoContexto(navegador, origem, idioma, bloqueadas, viewport) {
  const contexto = await navegador.newContext({
    viewport,
    locale: LOCALE[idioma],
    timezoneId: "America/Sao_Paulo",
    serviceWorkers: "block",
  });
  await contexto.route("**/*", (rota) => {
    const url = rota.request().url();
    if (deveBloquear(url, origem)) {
      try {
        bloqueadas.add(new URL(url).host);
      } catch {
        bloqueadas.add(url.slice(0, 40));
      }
      return rota.abort("blockedbyclient");
    }
    return rota.continue();
  });
  return contexto;
}

/** Abre uma página e devolve o #root pronto. Lança em qualquer sinal de erro. */
async function capturar(navegador, origem, { caminho, idioma }, bloqueadas) {
  const contexto = await novoContexto(navegador, origem, idioma, bloqueadas, {
    width: 1280,
    height: 900,
  });
  const pagina = await contexto.newPage();
  const errosDaPagina = [];
  pagina.on("pageerror", (erro) => errosDaPagina.push(erro.message));

  try {
    const resposta = await pagina.goto(`${origem}${caminho}`, { waitUntil: "load" });
    if (!resposta || resposta.status() !== 200) {
      throw new Error(`status ${resposta?.status()}`);
    }
    // Pronto = tem título e não tem spinner.
    await pagina.waitForFunction(
      () => {
        const r = document.getElementById("root");
        return !!r && !!r.querySelector("h1") && !r.querySelector(".animate-spin");
      },
      undefined,
      { timeout: 30_000 },
    );
    await pagina.waitForLoadState("networkidle");
    await pagina.evaluate(() => document.fonts.ready.then(() => undefined));

    // Estável = o #root parou de mudar (animação de entrada, efeitos).
    let anterior = "";
    let atual = await pagina.innerHTML("#root");
    for (let i = 0; i < 20 && atual !== anterior; i++) {
      await pagina.waitForTimeout(250);
      anterior = atual;
      atual = await pagina.innerHTML("#root");
    }
    if (atual !== anterior) throw new Error("o #root não parou de mudar em 5s");

    const { pathname } = new URL(pagina.url());
    if (pathname !== caminho) throw new Error(`a página foi para ${pathname}`);

    const { areas, idiomaDaPagina, texto, titulo } = await pagina.evaluate(() => {
      const ganchos = /** @type {any} */ (window).__sbPreRender;
      const r = document.getElementById("root");
      return {
        areas: ganchos ? ganchos.areas() : null,
        idiomaDaPagina: ganchos ? ganchos.idioma() : null,
        texto: r?.innerText ?? "",
        titulo: r?.querySelector("h1")?.textContent ?? "",
      };
    });
    if (!areas) throw new Error("o main.tsx não expôs window.__sbPreRender");
    if (idiomaDaPagina !== idioma) {
      throw new Error(`abriu em "${idiomaDaPagina}", esperado "${idioma}"`);
    }
    if (texto.trim().length < 200) throw new Error("o #root tem menos de 200 caracteres de texto");
    if (errosDaPagina.length) throw new Error(`erro na página: ${errosDaPagina.join(" | ")}`);

    return { conteudo: atual, areas: [...areas].sort(), titulo };
  } finally {
    await contexto.close();
  }
}

/**
 * Reabre a página JÁ GRAVADA, como visitante no celular, e acompanha o #root
 * desde antes do JavaScript: se em algum momento depois do HTML pronto o título
 * mudar, sumir, virar chave de tradução ou o texto encolher, o visitante viu a
 * página piscar. Isso derruba o build. É a guarda do "sem troca ao carregar":
 * uma página que passe a carregar um módulo ou uma área de texto nova sem que o
 * main.tsx saiba esperar aparece aqui, e não na mão de quem visita.
 */
async function conferirSemPiscar(navegador, origem, { caminho, idioma, titulo }, bloqueadas) {
  const contexto = await novoContexto(navegador, origem, idioma, bloqueadas, {
    width: 390,
    height: 844,
  });
  await contexto.addInitScript(() => {
    const w = /** @type {any} */ (window);
    w.__sbQuadros = [];
    const registrar = (fimDoParser = false) => {
      const r = document.getElementById("root");
      if (!r) return;
      w.__sbQuadros.push({
        fimDoParser,
        visivel: getComputedStyle(r).visibility !== "hidden",
        titulo: r.querySelector("h1")?.textContent ?? null,
        texto: r.innerText.length,
        spinner: !!r.querySelector(".animate-spin"),
      });
    };
    new MutationObserver(() => registrar()).observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-pre-render-oculto"],
    });
    // "interactive" = o parser terminou e os scripts de módulo AINDA não
    // rodaram: é o #root exatamente como veio no HTML.
    document.addEventListener("readystatechange", () => {
      if (document.readyState === "interactive") registrar(true);
    });
  });
  const pagina = await contexto.newPage();
  try {
    await pagina.goto(`${origem}${caminho}`, { waitUntil: "load" });
    await pagina.waitForLoadState("networkidle");
    await pagina.waitForTimeout(300);
    const quadros = await pagina.evaluate(() => /** @type {any} */ (window).__sbQuadros);
    const primeiro = quadros.find((q) => q.fimDoParser);
    if (!primeiro?.visivel || primeiro.titulo !== titulo) {
      throw new Error("o HTML gravado não aparece para o visitante antes do JavaScript");
    }
    const ruim = quadros.find(
      (q) =>
        quadros.indexOf(q) > quadros.indexOf(primeiro) &&
        q.visivel &&
        (q.titulo !== titulo || q.spinner || q.texto < primeiro.texto * 0.8),
    );
    if (ruim) {
      throw new Error(
        `a página pisca ao montar: título "${titulo}" virou "${ruim.titulo}" ` +
          `(texto ${primeiro.texto} → ${ruim.texto}${ruim.spinner ? ", com spinner" : ""})`,
      );
    }
  } finally {
    await contexto.close();
  }
}

/** Roda `fn` em todos os itens, `n` por vez; o primeiro erro vence. */
async function emParalelo(itens, n, fn) {
  const resultados = new Array(itens.length);
  let proximo = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, itens.length) }, async () => {
      while (proximo < itens.length) {
        const i = proximo++;
        resultados[i] = await fn(itens[i]);
      }
    }),
  );
  return resultados;
}

function comRota(alvo, erro) {
  return new Error(
    `[pre-render] ${alvo.caminho} falhou: ${erro instanceof Error ? erro.message : erro}`,
  );
}

// ── execução ────────────────────────────────────────────────
async function main() {
  const inicio = Date.now();
  // Último recurso: se algo travar fora das páginas (abrir o navegador, fechar),
  // o processo sai com erro. `unref` para não segurar um build que terminou.
  setTimeout(() => {
    console.error(`[pre-render] passou de ${LIMITE_TOTAL_MS / 60_000} min; o build falha.`);
    process.exit(1);
  }, LIMITE_TOTAL_MS).unref();
  const alvos = ROTAS_PRE_RENDERIZADAS.flatMap((rota) =>
    IDIOMAS_SERVIDOS.map((idioma) => ({ idioma, caminho: caminhoNoIdioma(rota, idioma) })),
  );

  // Lê todos os shells ANTES de gravar qualquer um: a captura precisa dos
  // shells ainda vazios, e o servidor serve o que está no disco.
  for (const alvo of alvos) {
    const arquivo = join(DIST, arquivoDoShell(alvo.caminho));
    if (!existsSync(arquivo)) {
      throw new Error(`[pre-render] ${arquivo} não existe. O gen-route-heads rodou antes?`);
    }
    alvo.arquivo = arquivo;
    alvo.html = readFileSync(arquivo, "utf8");
  }

  const { servidor, origem } = await servirDist();
  const navegador = await abrirNavegador();
  const bloqueadas = new Set();
  try {
    // 1. Captura, com os shells ainda vazios.
    const capturas = await emParalelo(alvos, PARALELO, async (alvo) => {
      const t0 = Date.now();
      try {
        const captura = await comLimite(
          capturar(navegador, origem, alvo, bloqueadas),
          LIMITE_POR_PAGINA_MS,
          "a captura",
        );
        console.log(
          `[pre-render] ${alvo.caminho} capturada (${captura.conteudo.length} bytes, ${Date.now() - t0} ms)`,
        );
        return { ...alvo, ...captura };
      } catch (erro) {
        throw comRota(alvo, erro);
      }
    });

    // A versão em espanhol idêntica à portuguesa é sinal de idioma que não pegou.
    for (const rota of ROTAS_PRE_RENDERIZADAS) {
      const [pt, es] = IDIOMAS_SERVIDOS.map((idioma) =>
        capturas.find((c) => c.caminho === caminhoNoIdioma(rota, idioma)),
      );
      if (pt && es && pt.conteudo === es.conteudo) {
        throw new Error(`[pre-render] ${rota} saiu igual em português e espanhol.`);
      }
    }

    // 2. Grava. O index.html é também o fallback da SPA: o rewrite do
    // vercel.json manda toda rota sem arquivo para ele. Com a landing gravada
    // nele, /dashboard, /futebol/jogo/123 e cia. piscariam a landing antes de
    // montar. Por isso o fallback passa a ser uma cópia LIMPA, o spa.html
    // (vercel.json aponta para ele), e só a raiz "/" fica com conteúdo.
    const indice = alvos.find((a) => a.caminho === "/");
    writeFileSync(join(DIST, ARQUIVO_DO_FALLBACK), indice.html, "utf8");
    for (const c of capturas) {
      writeFileSync(c.arquivo, gravarNoShell(c.html, c), "utf8");
    }

    // 3. Confere, já com os shells gravados, que nada pisca ao montar.
    await emParalelo(capturas, PARALELO, async (c) => {
      try {
        await comLimite(
          conferirSemPiscar(navegador, origem, c, bloqueadas),
          LIMITE_POR_PAGINA_MS,
          "a conferência",
        );
      } catch (erro) {
        throw comRota(c, erro);
      }
    });
  } finally {
    // Navegador travado pode não fechar nunca: espera um pouco e segue.
    await comLimite(navegador.close(), 10_000, "fechar o navegador").catch(() => undefined);
    servidor.close();
  }

  console.log(
    `[pre-render] ${alvos.length} páginas gravadas e conferidas em ${((Date.now() - inicio) / 1000).toFixed(1)}s; ` +
      `bloqueado: ${[...bloqueadas].sort().join(", ") || "nada"}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    // Sai já: um Chromium que demore a morrer não pode segurar o build.
    () => process.exit(0),
    (erro) => {
      console.error(erro instanceof Error ? erro.message : erro);
      process.exit(1);
    },
  );
}
