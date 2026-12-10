import React, { Suspense, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AchievementProvider } from "@/components/bolao/AchievementProvider";
import { ReferralProvider } from "@/components/ReferralProvider";
import { Routes, Route, Outlet, Navigate } from "react-router-dom";
import { createBrowserHistory } from "@remix-run/router";
import { criarHistoricoPorIdioma } from "@/i18n/historico-por-idioma";
import { RoteadorComHistorico } from "@/i18n/RoteadorComHistorico";
import { aplicarIdiomaDaUrl, decisaoDaUrlAtual, idiomaDasRotas } from "@/i18n/init";
import { MoedaProvider } from "@/config/MoedaProvider";
import { BolaoLayout } from "@/components/bolao/BolaoLayout";
import LandingEcossistema from "./pages/LandingEcossistema";
import ProtectedRoute from "./components/ProtectedRoute";
import PremiumRoute from "./components/PremiumRoute";
import { PortaoDoSocio } from "./components/socios/PortaoDoSocio";
import { ROTA_DO_CRM, ROTA_DOS_SOCIOS } from "./components/socios/crm-vocabulario";
import { FichaAntiga } from "./components/socios/FichaAntiga";
import { ROTA_DO_PLACAR } from "./components/placar/placar-vocabulario";
import { PostHogPageView } from "./components/PostHogPageView";
import { ChegadaDoTelegram } from "./components/ChegadaDoTelegram";
import { IdentidadeAnalytics } from "./components/IdentidadeAnalytics";
import { CrossSellManager } from "./components/crosssell/CrossSellManager";
import { PesquisaDePerfil } from "./components/perfil/PesquisaDePerfil";
import { Porteiro } from "./components/perfil/Porteiro";
import { EnvironmentBanner } from "./components/EnvironmentBanner";
import Footer from "./components/Footer";
import { lazyWithRetry } from "./lib/lazy-with-retry";
import { TituloPadrao } from "@/components/TituloPadrao";

// Lazy-loaded pages (not critical for first paint).
// Usa `lazyWithRetry` em vez de `React.lazy` direto pra detectar falha de
// chunk após deploy (hash dos chunks muda, navegador com versão antiga
// cacheada tenta carregar chunk inexistente -> "Failed to fetch dynamically
// imported module" -> tela branca). Helper força reload uma vez por sessão
// pra pegar build novo.
//
// ⚠️ Antes de tornar uma página ansiosa de novo, saiba o que ela arrasta junto.
// Cada import estático aqui em cima entra no PACOTE DE ENTRADA — o arquivo que
// toda página baixa e interpreta antes do primeiro pixel, inclusive as que não
// usam nada daquilo.
//
// Foi assim que o pacote chegou a 1,8 MB: o NBADashboard puxava o recharts pela
// GameChart, o Picks puxava o vaul pelo ui/drawer, e o Futebol no celular
// pagava por gráficos e gavetas que nunca desenha. As quatro abaixo são rotas
// de detalhe ou de entrada fria — quem chega nelas pode esperar o pedaço
// próprio, e todo o resto do produto deixa de pagar por elas.
//
// A landing do ecossistema ("/") continua ansiosa de propósito: é a porta de
// entrada mais comum e mais fria, a única onde uma ida extra ao servidor
// apareceria.
const Landing = lazyWithRetry(() => import("./pages/Landing"));
const Auth = lazyWithRetry(() => import("./pages/Auth"));
const Picks = lazyWithRetry(() => import("./pages/Picks"));
const NBADashboard = lazyWithRetry(() => import("./pages/NBADashboard"));
const Betinho = lazyWithRetry(() => import("./pages/Betinho"));
const Onboarding = lazyWithRetry(() => import("./pages/Onboarding"));
const AceiteDosTermos = lazyWithRetry(() => import("./pages/AceiteDosTermos"));
const Inicio = lazyWithRetry(() => import("./pages/Inicio"));
const DashboardTest = lazyWithRetry(() => import("./pages/DashboardTest"));
const Bets = lazyWithRetry(() => import("./pages/Bets"));
const Bankroll = lazyWithRetry(() => import("./pages/Bankroll"));
const BettingDashboard = lazyWithRetry(() => import("./pages/BettingDashboard"));
const PlayerSelectionTest = lazyWithRetry(() => import("./pages/PlayerSelectionTest"));
const PlayerSelection = lazyWithRetry(() => import("./pages/PlayerSelection"));
const Analysis = lazyWithRetry(() => import("./pages/Analysis"));
const Waitlist = lazyWithRetry(() => import("./pages/Waitlist"));
const Paywall = lazyWithRetry(() => import("./pages/Paywall"));
const PaywallDashboard = lazyWithRetry(() => import("./pages/PaywallDashboard"));
const PaywallPlatform = lazyWithRetry(() => import("./pages/PaywallPlatform"));
const Planos = lazyWithRetry(() => import("./pages/Planos"));
// Variações de LP de teste (tráfego pago, noindex). Uma rota por variação,
// resolvida pelo registry em pages/lp/variants.ts.
const LpVariant = lazyWithRetry(() => import("./pages/lp/LpVariant"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
// Painel dos sócios: rota escondida, fora de todo menu. O portão vem eager
// porque ele decide o que renderizar ANTES de valer a pena baixar o painel.
const PainelDosSocios = lazyWithRetry(() => import("./pages/PainelDosSocios"));
const FeedbacksDoCrm = lazyWithRetry(() => import("./pages/FeedbacksDoCrm"));
const AssinaturasDoCrm = lazyWithRetry(() => import("./pages/AssinaturasDoCrm"));
const ColombiaDoCrm = lazyWithRetry(() => import("./pages/ColombiaDoCrm"));
// O segundo andar da área: o placar da metodologia.
const PlacarDaMetodologia = lazyWithRetry(() => import("./pages/PlacarDaMetodologia"));
const ComoUsar = lazyWithRetry(() => import("./pages/ComoUsar"));
const Games = lazyWithRetry(() => import("./pages/Games"));
const GameDetail = lazyWithRetry(() => import("./pages/GameDetail"));
const Settings = lazyWithRetry(() => import("./pages/Settings"));
const Perfil = lazyWithRetry(() => import("./pages/Perfil"));
const Report = lazyWithRetry(() => import("./pages/Report"));
const SharePage = lazyWithRetry(() => import("./pages/SharePage"));
const Analise360List = lazyWithRetry(() => import("./pages/Analise360List"));
const Analise360Detail = lazyWithRetry(() => import("./pages/Analise360Detail"));
const HomeNBA = lazyWithRetry(() => import("./pages/HomeNBA"));
const FutebolHoje = lazyWithRetry(() => import("./pages/FutebolHoje"));
const FutebolOportunidades = lazyWithRetry(() => import("./pages/FutebolOportunidades"));
const FutebolJogos = lazyWithRetry(() => import("./pages/FutebolJogos"));
const FutebolJogo = lazyWithRetry(() => import("./pages/FutebolJogo"));
const FutebolCampeonatos = lazyWithRetry(() => import("./pages/FutebolCampeonatos"));
const FutebolCampeonato = lazyWithRetry(() => import("./pages/FutebolCampeonato"));
const FutebolTime = lazyWithRetry(() => import("./pages/FutebolTime"));
const FutebolLP = lazyWithRetry(() => import("./pages/FutebolLP"));
const FutebolAssinar = lazyWithRetry(() => import("./pages/FutebolAssinar"));
const BolaoEntry = lazyWithRetry(() => import("./pages/BolaoEntry"));
const BolaoHome = lazyWithRetry(() => import("./pages/BolaoHome"));
const BolaoDetail = lazyWithRetry(() => import("./pages/BolaoDetail"));
const BolaoPalpites = lazyWithRetry(() => import("./pages/BolaoPalpites"));
const BolaoJoin = lazyWithRetry(() => import("./pages/BolaoJoin"));
const BolaoWelcome = lazyWithRetry(() => import("./pages/BolaoWelcome"));
const BolaoLP = lazyWithRetry(() => import("./pages/BolaoLP"));
const Privacidade = lazyWithRetry(() => import("./pages/Privacidade"));
const AuthCallback = lazyWithRetry(() => import("./pages/AuthCallback"));

const queryClient = new QueryClient();

const LazyFallback = () => (
  <div className="theme-bolao min-h-screen bg-canvas flex items-center justify-center">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-forest"></div>
  </div>
);

/**
 * O histórico do site: o do navegador, embrulhado para que o prefixo `/es` das
 * páginas públicas viva só na barra de endereço (#633). Ver historico-por-idioma.ts.
 */
function criarHistoricoDoSite() {
  return criarHistoricoPorIdioma(createBrowserHistory({ v5Compat: true }), {
    idioma: idiomaDasRotas,
    decidir: decisaoDaUrlAtual,
    aplicar: aplicarIdiomaDaUrl,
  });
}

const App = () => {
  // Criado uma vez, na primeira pintura, e não no carregamento do módulo: a
  // essa altura o `iniciarIdioma` já pôs o endereço no idioma certo.
  const [historico] = useState(criarHistoricoDoSite);
  return (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AchievementProvider>
      <Toaster />
      <Sonner />
      <ReferralProvider>
      <RoteadorComHistorico history={historico}>
        <EnvironmentBanner />
        <PostHogPageView />
        {/* Telemetria de sessão: identidade e atribuição do Telegram. Vizinhos
            do PostHogPageView de propósito — os três são componentes-sentinela,
            montam uma vez e não desenham nada, e precisam estar DENTRO do
            roteador porque leem a rota. */}
        <IdentidadeAnalytics />
        <ChegadaDoTelegram />
        {/* O título da aba para quem não monta <Seo>. Fica com os outros
            sentinelas porque é da PESSOA e não de uma tela. Ver TituloPadrao. */}
        <TituloPadrao />
        <CrossSellManager />
        {/* A pesquisa de perfil é da PESSOA, não de uma tela: por isso mora
            aqui com os outros sentinelas, e não pendurada numa página. Ela
            segura os tours enquanto estiver na frente. (#523) */}
        <PesquisaDePerfil />
        {/* O porteiro NÃO é vizinho dos sentinelas acima: ele embrulha as
            rotas porque precisa poder aparecer no lugar delas. Os outros
            desenham por cima do produto; este substitui o produto. (#551) */}
        {/* A moeda é da PESSOA, como o título da aba: por isso mora aqui e não
            pendurada numa tela. Ela embrulha as rotas porque precisa poder
            repintar o dinheiro já desenhado quando alguém troca — `fmtDinheiro`
            lê estado de módulo, que o React não enxerga. Ver MoedaProvider. */}
        <MoedaProvider>
        <Porteiro>
        <Suspense fallback={<LazyFallback />}>
          <Routes>
            <Route path="/" element={<LandingEcossistema />} />
            <Route path="/nba" element={<Landing />} />
            <Route path="/home-nba" element={<HomeNBA />} />
            <Route path="/oportunidades" element={
              <ProtectedRoute allowNbaOffSeason>
                <Picks />
              </ProtectedRoute>
            } />
            <Route path="/betinho" element={<Betinho />} />
            {/* Variante da LP do Betinho pra usuários vindos do bolão da Copa.
                Mesmo componente; useLocation detecta a rota e troca hero +
                "como funciona". CTAs em /bolao/.../palpites apontam pra cá. */}
            <Route path="/betinho/bolao" element={<Betinho />} />
            <Route path="/auth" element={
              <ProtectedRoute requireAuth={false}>
                <Auth />
              </ProtectedRoute>
            } />
            {/* Sem ProtectedRoute: o callback do OAuth chega com o usuário
                "logado" (sessão criada pelo token da URL) e o
                requireAuth={false} o expulsaria pro /onboarding antes de
                rodar a própria lógica (criar linha na users, redirect). */}
            <Route path="/auth/callback" element={<AuthCallback />} />
            {/* Aceite dos termos de quem ganhou conta pelo Google sem passar
                pela caixa do cadastro (#607). Sob /auth de propósito: fica
                fora da pesquisa de perfil, como as outras telas de entrada. */}
            <Route path="/auth/aceite" element={
              <ProtectedRoute>
                <AceiteDosTermos />
              </ProtectedRoute>
            } />
            <Route path="/onboarding" element={
              <ProtectedRoute>
                <Onboarding />
              </ProtectedRoute>
            } />
            <Route path="/inicio" element={
              <ProtectedRoute>
                <Inicio />
              </ProtectedRoute>
            } />
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <DashboardTest />
              </ProtectedRoute>
            } />
            <Route path="/bets" element={
              <ProtectedRoute>
                <Bets />
              </ProtectedRoute>
            } />
            <Route path="/bankroll" element={
              <ProtectedRoute>
                <Bankroll />
              </ProtectedRoute>
            } />
            <Route path="/betting-dashboard" element={
              <ProtectedRoute>
                <BettingDashboard />
              </ProtectedRoute>
            } />
            <Route path="/analysis" element={
              <ProtectedRoute>
                <Analysis />
              </ProtectedRoute>
            } />
            <Route path="/home-games" element={<Games />} />
            <Route path="/game/:gameId" element={<GameDetail />} />
            {/* Futebol (value bet) — protótipo lendo BigQuery via FDW no dev.
                Rotas públicas por enquanto, igual /home-games. */}
            <Route path="/futebol" element={<FutebolHoje />} />
            <Route path="/futebol/comecar" element={<FutebolLP />} />
            <Route path="/futebol/oportunidades" element={<FutebolOportunidades />} />
            <Route path="/futebol/jogos" element={<FutebolJogos />} />
            <Route path="/futebol/jogo/:fixtureId" element={<FutebolJogo />} />
            {/* Rodada, tabela e artilheiros saíram da agenda (/futebol/jogos) e
                moraram aqui, porque são conceitos por liga. */}
            <Route path="/futebol/campeonatos" element={<FutebolCampeonatos />} />
            <Route path="/futebol/campeonato/:slug" element={<FutebolCampeonato />} />
            <Route path="/futebol/time/:teamId" element={<FutebolTime />} />
            {/* A paywall do futebol foi absorvida pela do site (issue #297).
                Em produção quem responde é o 301 do vercel.json; esta rota é a
                rede para o dev local, que não lê aquele arquivo. Nos dois casos
                a query string sobrevive: o endereço circulou em links com utm e
                ref, e perdê-los apagaria a atribuição. */}
            <Route path="/futebol/assinar" element={<FutebolAssinar />} />
            <Route path="/nba-dashboard/:playerName" element={<NBADashboard />} />
            <Route path="/waitlist" element={<Waitlist />} />
            <Route path="/paywall" element={<Paywall />} />
            <Route path="/paywall-dashboard" element={<PaywallDashboard />} />
            <Route path="/paywall-platform" element={<PaywallPlatform />} />
            <Route path="/planos" element={<Planos />} />
            <Route path="/lp/:slug" element={<LpVariant />} />
            <Route path="/como-usar" element={<ComoUsar />} />
            {/* Área dos sócios. Sem ProtectedRoute de propósito: aquele
                REDIRECIONA para o login, e um redirecionamento denuncia que
                existe algo ali. O portão devolve a página de não encontrado.
                Ele embrulha até os redirecionamentos: mandar um curioso para o
                andar de baixo seria anunciar o andar de baixo. */}
            <Route path={ROTA_DOS_SOCIOS} element={<PortaoDoSocio><Navigate to={ROTA_DO_CRM} replace /></PortaoDoSocio>} />
            {/* O CRM, um andar abaixo da raiz da área (ADR 0001). */}
            <Route path={ROTA_DO_CRM} element={<PortaoDoSocio><PainelDosSocios /></PortaoDoSocio>} />
            {/* Antes da rota com parametro: o React Router ja prioriza
                segmento fixo, e a ordem aqui torna isso visivel para quem le. */}
            <Route path={`${ROTA_DO_CRM}/feedbacks`} element={<PortaoDoSocio><FeedbacksDoCrm /></PortaoDoSocio>} />
            {/* A fila de cobranca das assinaturas dadas na mao. */}
            <Route path={`${ROTA_DO_CRM}/assinaturas`} element={<PortaoDoSocio><AssinaturasDoCrm /></PortaoDoSocio>} />
            {/* Vendas na Colômbia: o que a declaração do IVA na DIAN precisa (#569). */}
            <Route path={`${ROTA_DO_CRM}/colombia`} element={<PortaoDoSocio><ColombiaDoCrm /></PortaoDoSocio>} />
            {/* A ficha desenha o MESMO painel com o modal aberto por cima:
                o endereço continua compartilhável, e abrir um lead não tira
                ninguém da lista. */}
            <Route path={`${ROTA_DO_CRM}/:id`} element={<PortaoDoSocio><PainelDosSocios /></PortaoDoSocio>} />
            {/* O placar da metodologia, o outro andar da área (ADR 0001). */}
            <Route path={ROTA_DO_PLACAR} element={<PortaoDoSocio><PlacarDaMetodologia /></PortaoDoSocio>} />
            {/* O endereço antigo da ficha, de quando o CRM morava na raiz. */}
            <Route path={`${ROTA_DOS_SOCIOS}/:id`} element={<PortaoDoSocio><FichaAntiga /></PortaoDoSocio>} />
            <Route path="/report" element={
              <ProtectedRoute>
                <Report />
              </ProtectedRoute>
            } />
            <Route path="/analise-360" element={
              <ProtectedRoute allowNbaOffSeason>
                <PremiumRoute redirectTo="/planos">
                  <Analise360List />
                </PremiumRoute>
              </ProtectedRoute>
            } />
            <Route path="/analise-360/:triggerPlayerId" element={
              <ProtectedRoute allowNbaOffSeason>
                <PremiumRoute redirectTo="/planos">
                  <Analise360Detail />
                </PremiumRoute>
              </ProtectedRoute>
            } />
            <Route path="/share/:token" element={<SharePage />} />
            <Route path="/settings" element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            } />
            {/* Tela de conta do mobile — o mesmo conteúdo que no desktop mora
                no dropdown do pill "Perfil". */}
            <Route path="/perfil" element={
              <ProtectedRoute>
                <Perfil />
              </ProtectedRoute>
            } />
            {/* Bolão Copa do Mundo — todas as rotas wrappadas em BolaoLayout
                pra aplicar o tema "Direção A" (rebrand). Resto do app continua
                com tema "terminal" do legado. */}
            {/* /bolao = landing publica pra deslogado, dashboard pra logado */}
            <Route path="/bolao" element={<BolaoLayout><Outlet /></BolaoLayout>}>
              <Route index element={<BolaoEntry />} />
              {/* LP enxuta pra campanhas/anuncios — publica, sem auth */}
              <Route path="comecar" element={<BolaoLP />} />
              <Route path="entrar/:code" element={
                <ProtectedRoute>
                  <BolaoJoin />
                </ProtectedRoute>
              } />
              <Route path=":id" element={
                <ProtectedRoute>
                  <BolaoDetail />
                </ProtectedRoute>
              } />
              <Route path=":id/welcome" element={
                <ProtectedRoute>
                  <BolaoWelcome />
                </ProtectedRoute>
              } />
              <Route path=":id/palpites" element={
                <ProtectedRoute>
                  <BolaoPalpites />
                </ProtectedRoute>
              } />
            </Route>
            {/* Termos de Uso + Política de Privacidade — público, sem auth */}
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/termos" element={<Privacidade />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Footer />
        </Suspense>
        </Porteiro>
        </MoedaProvider>
      </RoteadorComHistorico>
      </ReferralProvider>
      </AchievementProvider>
    </TooltipProvider>
  </QueryClientProvider>
  );
};

export default App;
