import { useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import i18next from 'i18next'
import App from './App.tsx'
import './index.css'
// Fonte do rebrand do Bolão — Inter Variable (UI + display).
// Display usa peso alto + tracking apertado em vez de serif, mantendo coesão
// com a identidade "data/profissional" do Smart Betting.
import '@fontsource-variable/inter'
import posthog from 'posthog-js'
import { PostHogProvider } from '@posthog/react'
import { config } from './config/environment'
// A inicialização do idioma é GLOBAL e acontece UMA vez, aqui. Antes do #534
// três telas importavam o i18next cada uma por conta própria, e nenhuma delas
// usava. Ver src/i18n/init.ts.
import { iniciarIdioma } from './i18n/init'
import { PRE_CARGA_DAS_PAGINAS } from './paginas-pre-renderizadas'

iniciarIdioma()

// Initialize PostHog
if (config.posthog.key) {
  posthog.init(config.posthog.key, {
    api_host: config.posthog.host,
    person_profiles: 'identified_only', // Only create profiles for identified users
    capture_pageview: false, // We'll handle pageviews manually with React Router
    capture_pageleave: true,
  })
}

// ── Páginas pré-renderizadas (#638) ─────────────────────────
// As páginas de divulgação chegam com o HTML pronto dentro do #root
// (scripts/pre-render.mjs). A aplicação continua montando do zero com
// createRoot, e o primeiro desenho do React substitui esse HTML. Para não haver
// troca visível, ANTES de montar baixamos o que a página vai pedir logo de
// cara: o módulo da página (senão o primeiro desenho seria o spinner do
// <Suspense>) e as áreas de texto que a captura registrou (senão os textos
// sairiam como chave até o catálogo chegar).
const raiz = document.getElementById('root')!
const caminhoSemIdioma = window.location.pathname.replace(/^\/es(?=\/|$)/, '') || '/'
// HTML pronto de OUTRA rota (cache velho, fallback trocado) não pode aparecer
// nem segurar a montagem: limpa e segue como uma SPA comum.
const PRE_RENDERIZADA =
  raiz.dataset.preRender === caminhoSemIdioma ? raiz.dataset.preRender : undefined
if (raiz.dataset.preRender && !PRE_RENDERIZADA) raiz.replaceChildren()
const AREAS_DA_PAGINA = (raiz.dataset.preRenderAreas ?? '').split(',').filter(Boolean)

/** O véu injetado no <head> esconde o HTML pronto de quem não bate com a
 *  captura (sessão guardada ou outro idioma). Sai no primeiro desenho do React,
 *  no mesmo quadro: quem estava sob o véu passa a ver o que vê hoje. */
function RetirarVeu() {
  useLayoutEffect(() => {
    document.documentElement.removeAttribute('data-pre-render-oculto')
  }, [])
  return null
}

/** Resolve quando o i18next terminou de iniciar E tem as áreas da página.
 *  Só `loadNamespaces` não basta: antes do fim da inicialização o
 *  `useTranslation` ainda se diz "não pronto" e desenha a chave crua. */
function textosProntos(areas: string[]): Promise<void> {
  const iniciado = i18next.isInitialized
    ? Promise.resolve()
    : new Promise<void>((resolve) => i18next.on('initialized', () => resolve()))
  return iniciado
    .then(() => i18next.loadNamespaces(areas))
    .then(() => {
      const faltando = areas.filter((area) => !i18next.hasLoadedNamespace(area))
      if (faltando.length) throw new Error(`áreas sem carregar: ${faltando.join(', ')}`)
    })
}

function montar() {
  createRoot(raiz).render(
    <HelmetProvider>
      <PostHogProvider client={posthog}>
        <RetirarVeu />
        <App />
      </PostHogProvider>
    </HelmetProvider>
  );
}

// A captura do build (navegador sem tela) pergunta por aqui quais áreas de
// texto a página usou. Só existe sob automação: visita real não ganha global.
if (navigator.webdriver) {
  ;(window as unknown as { __sbPreRender?: unknown }).__sbPreRender = {
    areas: () => Object.keys(i18next.store?.data?.[i18next.language] ?? {}),
    idioma: () => i18next.language,
  }
}

if (PRE_RENDERIZADA) {
  const preCarga = PRE_CARGA_DAS_PAGINAS[PRE_RENDERIZADA] ?? (async () => {})
  Promise.all([preCarga(), textosProntos(AREAS_DA_PAGINA)])
    // Falhou baixar? Monta assim mesmo: pior seria a página não abrir.
    .catch(() => undefined)
    .finally(montar)
} else {
  montar()
}
