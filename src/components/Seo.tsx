import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import publicRoutes from "@/seo/public-routes.json";
import type { Idioma } from "@/i18n/idiomas";
import { idiomaAtivo } from "@/i18n/init";
import {
  caminhoNoIdioma,
  ehCaminhoPublico,
  separarIdiomaDoCaminho,
} from "@/i18n/caminho-por-idioma";
import { jsonLdNoIdioma } from "@/lib/structured-data";

/**
 * Origem canônica do site em produção. Todo canonical/og:url é montado a partir
 * daqui, então nunca hardcode o domínio nas páginas — passe só o `path`.
 */
export const SITE_URL = "https://www.smartbetting.app";

/** A copy de <head> que a PESSOA lê: o título da aba e a descrição do card. */
type CopyDoHead = { title: string; description: string };

/**
 * O default da marca, pra página que não está na tabela de rotas.
 *
 * É `Record<Idioma, …>` de propósito: idioma novo na matriz (src/i18n/idiomas.ts)
 * para de compilar aqui até alguém escrever a copy dele, em vez de a aba abrir
 * calada em português.
 */
export const PADRAO_DA_MARCA: Record<Idioma, CopyDoHead> = {
  pt: {
    title: "Smart Betting — Análises, Gestão e Ferramentas para Apostadores",
    description:
      "Análise de prop bets NBA, gestão de banca e ferramentas para apostadores que querem decidir com dados. Controle suas apostas e acompanhe seus resultados.",
  },
  es: {
    title: "Smart Betting: Pronósticos y Análisis para Apostadores",
    description:
      "Pronósticos de fútbol y NBA con datos, cuotas con valor y control de bankroll en Telegram. Herramienta de análisis, sin promesas de ganancia.",
  },
};

// Card social 1200×630 da marca ("Decida com dados."). Cards por produto em
// /og/og-futebol.jpg e /og/og-nba.jpg — as páginas passam via prop `image`.
const DEFAULT_IMAGE = `${SITE_URL}/og/og-default.jpg`;

/**
 * Uma linha da tabela de rotas públicas.
 *
 * O tipo é escrito aqui porque o JSON é heterogêneo — nem toda rota tem imagem,
 * canonical ou tradução — e ler campo opcional do literal inferido não compila.
 * `sitemap` fica fora porque é assunto do gen-sitemap, e não do <head>.
 */
export type RotaPublica = {
  path: string;
  title: string;
  description: string;
  image?: string;
  canonical?: string;
  /**
   * A MESMA copy nos outros idiomas, e só o que a pessoa LÊ: título e descrição.
   *
   * Cada página pública tem uma URL por idioma (`/futebol` e `/es/futebol`,
   * #633), e é este bloco que a versão em espanhol usa no <head>.
   */
  traducoes?: Partial<Record<Idioma, CopyDoHead & { image?: string }>>;
};

/**
 * A imagem do card de uma rota num idioma (#635). Precedência: prop explícita
 * > imagem da rota no idioma (`traducoes.es.image`) > imagem da rota em
 * português > card da marca. É a mesma queda do HTML servido
 * (`rotaNoIdioma` em scripts/seo-por-idioma.mjs).
 */
export function imagemDaRota(
  rota: RotaPublica | undefined,
  idioma: Idioma,
  imagemExplicita?: string,
): string {
  return imagemExplicita ?? rota?.traducoes?.[idioma]?.image ?? rota?.image ?? DEFAULT_IMAGE;
}

/**
 * Tabela de title/description/imagem por rota pública. É a MESMA fonte que o
 * `scripts/gen-route-heads.mjs` usa pra gerar o <head> servido no HTML e que o
 * `scripts/gen-sitemap.mjs` usa pra montar o sitemap. Um só lugar pra editar
 * essa copy, então o que o WhatsApp mostra nunca divirge do que a página diz.
 */
export const ROTAS_PUBLICAS: RotaPublica[] = publicRoutes;

const ROUTE_META = new Map(ROTAS_PUBLICAS.map((r) => [r.path, r] as const));

/** Monta uma URL absoluta a partir de um caminho relativo ("/futebol") ou
 * devolve a própria string se já vier absoluta. */
function toAbsolute(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${clean}`;
}

/** O `og:locale` de cada idioma: o mesmo que o gen-route-heads põe no HTML
 *  servido (scripts/seo-por-idioma.mjs). */
export const OG_LOCALE: Record<Idioma, string> = { pt: "pt_BR", es: "es_LA" };

/** O código de hreflang de cada idioma. `es` sem região: o espanhol do site é
 *  pan-hispânico e vale para qualquer país. */
export const HREFLANG: Record<Idioma, string> = { pt: "pt-BR", es: "es" };

/**
 * As alternativas de idioma de uma página pública: uma por idioma e o
 * `x-default` no português. Recebe o caminho canônico NO PADRÃO (sem /es);
 * caminho que não é página pública não tem versão em espanhol e volta vazio.
 */
export function alternativasDeIdioma(
  caminhoCanonico: string,
): { hreflang: string; href: string }[] {
  if (!caminhoCanonico.startsWith("/") || !ehCaminhoPublico(caminhoCanonico)) return [];
  const base = separarIdiomaDoCaminho(caminhoCanonico).caminho;
  const porIdioma = (Object.keys(HREFLANG) as Idioma[]).map((idioma) => ({
    hreflang: HREFLANG[idioma],
    href: toAbsolute(caminhoNoIdioma(base, idioma)),
  }));
  return [...porIdioma, { hreflang: "x-default", href: toAbsolute(caminhoNoIdioma(base, "pt")) }];
}

export type SeoProps = {
  /**
   * Rota pública (ex.: "/futebol"). Puxa title/description/imagem/canonical da
   * tabela `src/seo/public-routes.json`, a mesma que gera o <head> servido e o
   * sitemap. É a forma preferida: as props abaixo só existem pra sobrescrever
   * caso a caso ou pra páginas fora da tabela.
   */
  route?: string;
  /** Título da aba e do card social. Sem sufixo automático: passe completo. */
  title?: string;
  description?: string;
  /**
   * Caminho relativo da rota (ex.: "/futebol"). Vira `canonical` + `og:url`
   * absolutos. Omita em páginas que NÃO devem canonicalizar (ex.: rotas com
   * parâmetro variável sem versão pública fixa).
   */
  path?: string;
  /** Imagem de compartilhamento — caminho relativo ou URL absoluta (1200×630). */
  image?: string;
  type?: "website" | "article";
  /** Card do Twitter/X. Default grande — todos os nossos cards são 1200×630. */
  twitterCard?: "summary" | "summary_large_image";
  /** true → `noindex,nofollow`. Use em páginas públicas mas não-indexáveis. */
  noindex?: boolean;
  /** JSON-LD schema.org (objeto único ou lista). Serializado num <script>. */
  jsonLd?: object | object[];
  /** Tags extras de <head> específicas da página. */
  children?: React.ReactNode;
};

/**
 * Fonte única de verdade do `<head>` por rota. Centraliza title/description,
 * canonical, Open Graph e Twitter Card num só lugar — antes cada página
 * repetia isso na mão (inconsistente) e o canonical estático do index.html
 * colidia com o da página.
 */
export function Seo({
  route,
  title,
  description,
  path,
  image,
  type = "website",
  twitterCard = "summary_large_image",
  noindex = false,
  jsonLd,
  children,
}: SeoProps) {
  // `useTranslation` sem área nenhuma: este componente não mostra texto de
  // catálogo, ele só precisa REPINTAR quando o idioma muda. A troca acontece sem
  // recarregar a página, e sem esta assinatura o título da aba ficaria congelado
  // no idioma em que a página abriu — que é o defeito que o usuário viu.
  useTranslation();
  const idioma = idiomaAtivo();

  // Precedência: prop explícita > tradução da rota > tabela da rota > default.
  // A tradução entra ANTES da tabela porque a tabela é o idioma de referência;
  // rota sem bloco do idioma ativo cai nela, e a aba mostra português em vez de
  // código de chave. A guarda em `gen-route-heads.test.ts` é o que impede isso
  // de chegar na develop.
  const meta = route ? ROUTE_META.get(route) : undefined;
  const traduzido = meta?.traducoes?.[idioma];
  const finalTitle = title ?? traduzido?.title ?? meta?.title ?? PADRAO_DA_MARCA[idioma].title;
  const finalDescription =
    description ??
    traduzido?.description ??
    meta?.description ??
    PADRAO_DA_MARCA[idioma].description;
  const finalImage = imagemDaRota(meta, idioma, image);
  // `canonical` da tabela existe pra rotas que apontam pra outra URL
  // (ex.: /termos canonicaliza em /privacidade, evitando conteúdo duplicado).
  const canonicalNoPadrao = path ?? meta?.canonical ?? route;
  // Cada versão canonicaliza para SI mesma, nunca para a outra língua (#633):
  // `/es/futebol` aponta para `/es/futebol`, e `/es/termos` para `/es/privacidade`.
  const canonicalPath = canonicalNoPadrao ? caminhoNoIdioma(canonicalNoPadrao, idioma) : undefined;

  const canonical = canonicalPath ? toAbsolute(canonicalPath) : undefined;
  // As duas versões da página, ligadas por hreflang (#634). Só página pública
  // indexável tem versão em espanhol; tela interna fica sem.
  const alternativas =
    canonicalNoPadrao && !noindex ? alternativasDeIdioma(canonicalNoPadrao) : [];
  const imageAbs = toAbsolute(finalImage);
  // Na versão em espanhol, todo schema declara `inLanguage: es` (#635).
  const jsonLdArray = (jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : []).map(
    (schema) => jsonLdNoIdioma(schema, idioma),
  );

  return (
    <Helmet>
      <title>{finalTitle}</title>
      <meta name="description" content={finalDescription} />
      <meta
        name="robots"
        content={noindex ? "noindex,nofollow" : "index,follow"}
      />
      {canonical && <link rel="canonical" href={canonical} />}
      {alternativas.map((a) => (
        <link key={a.hreflang} rel="alternate" hrefLang={a.hreflang} href={a.href} />
      ))}

      {/* Open Graph */}
      <meta property="og:title" content={finalTitle} />
      <meta property="og:description" content={finalDescription} />
      <meta property="og:type" content={type} />
      {canonical && <meta property="og:url" content={canonical} />}
      <meta property="og:image" content={imageAbs} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale" content={OG_LOCALE[idioma]} />
      <meta property="og:site_name" content="Smart Betting" />

      {/* Twitter / X */}
      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:site" content="@smartbetting" />
      <meta name="twitter:title" content={finalTitle} />
      <meta name="twitter:description" content={finalDescription} />
      <meta name="twitter:image" content={imageAbs} />

      {jsonLdArray.map((schema, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}

      {children}
    </Helmet>
  );
}

export default Seo;
