// ============================================================
// As páginas de divulgação que chegam com o HTML pronto (#638).
//
// O build abre estas páginas num navegador sem tela e grava o HTML do #root no
// shell de cada rota (scripts/pre-render.mjs). A lista de rotas mora LÁ; aqui
// mora, para cada rota, o módulo da página, para o main.tsx poder baixá-lo
// ANTES de montar a aplicação. Sem isso o primeiro desenho do React seria o
// spinner do <Suspense> no lugar do conteúdo já pintado.
//
// As duas listas precisam bater: src/seo/pre-render.test.ts confere.
// ============================================================
import { lazyComPreCarga } from "./lib/lazy-with-retry";

export const Landing = lazyComPreCarga(() => import("./pages/Landing"));
export const Betinho = lazyComPreCarga(() => import("./pages/Betinho"));
export const Planos = lazyComPreCarga(() => import("./pages/Planos"));
export const ComoUsar = lazyComPreCarga(() => import("./pages/ComoUsar"));
export const FutebolLP = lazyComPreCarga(() => import("./pages/FutebolLP"));
export const BolaoEntry = lazyComPreCarga(() => import("./pages/BolaoEntry"));
export const BolaoLP = lazyComPreCarga(() => import("./pages/BolaoLP"));
export const Privacidade = lazyComPreCarga(() => import("./pages/Privacidade"));

/** Caminho em português (sem `/es`) → o que baixar antes de montar. A raiz
 *  não baixa nada: a LandingEcossistema já vem no pacote de entrada. */
export const PRE_CARGA_DAS_PAGINAS: Record<string, () => Promise<void>> = {
  "/": async () => {},
  "/futebol/comecar": FutebolLP.preCarregar,
  "/nba": Landing.preCarregar,
  "/betinho": Betinho.preCarregar,
  "/planos": Planos.preCarregar,
  "/bolao": BolaoEntry.preCarregar,
  "/bolao/comecar": BolaoLP.preCarregar,
  "/como-usar": ComoUsar.preCarregar,
  "/privacidade": Privacidade.preCarregar,
};
