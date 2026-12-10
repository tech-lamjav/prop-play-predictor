import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from './ui/button';
import {
  BarChart3,
  Calendar,
  LogIn,
  Zap,
  ChevronLeft,
  Target,
  Gauge,
  FileText,
  LayoutGrid,
  Wallet,
  Radar,
  Trophy,
  Bot,
  CircleUser,
  Users,
} from 'lucide-react';
import { IconSoccer, IconBasketball } from './icons/sports';
import { useAuth } from '../hooks/use-auth';
import { useSubscription } from '@/hooks/use-subscription';
import UserNav from './UserNav';
import { useTranslation } from 'react-i18next';
import { SeletorDeIdiomaCompacto } from './SeletorDeIdioma';
import { FutebolTrialChip } from './futebol/FutebolGate';
import { SHOW_BOLAO_ENTRY_POINTS } from '@/config/bolao';
import { ROTA_DO_CRM, ROTA_DOS_SOCIOS } from '@/components/socios/crm-vocabulario';
import { ROTA_DO_PLACAR } from '@/components/placar/placar-vocabulario';

/**
 * Header global de duas faixas (handoff "Header, Footer e cor secundária Areia",
 * variante forest — ver docs/design-system/handoff-header-footer.md).
 *
 * A separação existe porque o header antigo misturava dois níveis num dropdown
 * só: qual PRODUTO você está usando e qual ESPORTE está vendo.
 *
 *   Faixa 1 (60px) — produto: Análises · Betinho · Bolão + ações da conta
 *   Faixa 2 (46px) — esporte (Futebol · NBA) + sub-seções do produto ativo
 *
 * A faixa 3 do desenho (linha de contexto bege, "Futebol hoje — …") foi
 * cortada pelo Victor em 2026-07-24: repetia o que o H1 da página já diz.
 *
 * Fora do escopo desta entrega (não existem no app ainda): busca ⌘K,
 * "+4 esportes", "Odds em queda", "Favoritos", "Agenda".
 */

/**
 * ⚠️ `chave` e não `name`: texto resolvido dentro de tabela de módulo fica
 * preso no idioma em que foi escrito, e estas tabelas vivem fora de qualquer
 * componente. Quem traduz é a pintura. Mesmo padrão do `menu-da-conta`.
 */
type SubItem = { chave: string; href: string; icon: typeof BarChart3 };

/**
 * Conceito repetido usa o MESMO glifo nos dois esportes — "Hoje" era
 * `Calendar` no futebol e `BarChart3` na NBA, "Oportunidades" era `Zap` num e
 * `TrendingUp` no outro. Glifo diferente pra mesma coisa faz o usuário achar
 * que são coisas diferentes.
 */
const NBA_ITEMS: SubItem[] = [
  { chave: 'nav.hoje', href: '/home-nba', icon: LayoutGrid },
  { chave: 'nav.oportunidades', href: '/oportunidades', icon: Zap },
  { chave: 'nav.analise360', href: '/analise-360', icon: Radar },
  { chave: 'nav.jogos', href: '/home-games', icon: Calendar },
  { chave: 'nav.relatorio', href: '/report', icon: FileText },
];

const FUTEBOL_ITEMS: SubItem[] = [
  { chave: 'nav.hoje', href: '/futebol', icon: LayoutGrid },
  { chave: 'nav.oportunidades', href: '/futebol/oportunidades', icon: Zap },
  { chave: 'nav.jogos', href: '/futebol/jogos', icon: Calendar },
  // "Jogos" é a agenda por dia (todas as ligas); "Campeonatos" é a navegação por
  // liga, com rodada, tabela e artilheiros.
  { chave: 'nav.campeonatos', href: '/futebol/campeonatos', icon: Trophy },
];

/**
 * Os dois andares da área dos sócios (ADR 0001).
 *
 * Ficam na mesma faixa das sub-seções dos produtos porque são a mesma coisa do
 * ponto de vista de quem navega: uma área com duas telas. O que os diferencia é
 * que a rota é gated — quem não é sócio nunca chega numa URL que os mostre.
 */
const SOCIOS_ITEMS: SubItem[] = [
  { chave: 'nav.crm', href: ROTA_DO_CRM, icon: Users },
  { chave: 'nav.metodologia', href: ROTA_DO_PLACAR, icon: Gauge },
];

const BETINHO_ITEMS: SubItem[] = [
  { chave: 'nav.apostas', href: '/bets', icon: Target },
  // `Wallet` e não `BarChart3`: é a banca, e o gráfico já é "Análises" na
  // faixa 1. Mesmo glifo da banca no rodapé (ver docs/design-system/handoff-header-footer.md).
  { chave: 'nav.dashboard', href: '/betting-dashboard', icon: Wallet },
];

interface AnalyticsNavProps {
  className?: string;
  showBack?: boolean;
  backTo?: string;
  title?: string;
  /**
   * @deprecated Só existe o tema rebrand — o `terminal` saiu junto com a
   * reescrita do header. A prop continua aceita pra não churnar os 35
   * call sites que passam `variant="rebrand"` explicitamente.
   */
  variant?: 'rebrand';
  /**
   * Esconde a tab bar fixa do mobile, mantendo só o cabeçalho. Usado nas
   * landing pages de tráfego pago: lá o rodapé da viewport é do CTA, e duas
   * barras fixas brigariam pelo mesmo espaço do polegar.
   */
  semTabBar?: boolean;
  /**
   * Esconde as seções de produto do centro do cabeçalho (Análises, Betinho,
   * Bolão). Nas landing pages elas são porta de saída: o visitante veio de
   * anúncio pra uma oferta só, e cada link desses tira ele dela.
   */
  semSecoes?: boolean;
  /**
   * Esconde o "Assinar" de quem está deslogado. Nas landing pages de anúncio
   * (#596) ele levava ao /planos, com outros planos e preços, no meio de uma
   * oferta que já tem o próprio botão e o próprio preço.
   */
  semAssinar?: boolean;
}

export default function AnalyticsNav({
  className,
  showBack,
  backTo,
  title,
  semTabBar,
  semSecoes,
  semAssinar,
}: AnalyticsNavProps) {
  const location = useLocation();
  const { t: tComum } = useTranslation('comum');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isPremium } = useSubscription();

  const path = location.pathname;
  const isActive = (href: string) => path === href;

  /**
   * A tela pertence à seção? Vale a rota exata e as filhas dela. A faixa 2 usava
   * só igualdade, então bastava abrir um detalhe para o contexto sumir: em
   * /analise-360/1 e em /game/:id o cabeçalho ficava com uma faixa só, e a
   * pessoa perdia a navegação da NBA no meio do caminho. O futebol nunca teve
   * esse problema porque já testava por prefixo.
   */
  const daSecao = (href: string) => path === href || path.startsWith(`${href}/`);
  // Rotas de detalhe da NBA que não moram embaixo de nenhum item do menu.
  const NBA_DETALHES = ['/game/', '/nba-dashboard/'];

  const futebolActive = path.startsWith('/futebol');
  const nbaActive =
    NBA_ITEMS.some((i) => daSecao(i.href)) || NBA_DETALHES.some((p) => path.startsWith(p));
  const betinhoActive = BETINHO_ITEMS.some((i) => daSecao(i.href));
  const bolaoActive = path.startsWith('/bolao');
  const analisesActive = futebolActive || nbaActive;
  /**
   * A área dos sócios tem dois andares, e eles navegam como Futebol e NBA.
   *
   * Vivem aqui, e não numa faixa própria dentro da página, porque era isso que
   * fazia a área parecer outro produto: o resto do site troca de seção por
   * pílula no cabeçalho verde, e só ela trocava por um par de botões no meio do
   * conteúdo.
   *
   * Só aparecem quando já se está lá dentro — a rota é gated e não é anunciada.
   */
  const naAreaDosSocios = path.startsWith(ROTA_DOS_SOCIOS);

  // Sub-seções da faixa 2: seguem o produto ativo. Sem produto ativo (ex.:
  // /planos, /settings) a faixa 2 não aparece — não há o que contextualizar.
  const subItems = futebolActive
    ? FUTEBOL_ITEMS
    : nbaActive
      ? NBA_ITEMS
      : betinhoActive
        ? BETINHO_ITEMS
        : naAreaDosSocios
          ? SOCIOS_ITEMS
          : [];
  const showBand2 = subItems.length > 0;
  // Na área dos sócios a faixa 2 é só o par de andares, que entra pelo mesmo
  // caminho das sub-seções — sem pílulas de esporte à esquerda.

  const go = (href: string) => navigate(href);

  // ── Faixa 1: item de produto ──
  const sectionCls = (active: boolean) =>
    `flex items-center gap-2 h-[38px] px-4 rounded-[10px] text-[13px] tracking-[-0.01em] transition-colors ${
      active
        ? 'bg-sand text-forest font-semibold hover:bg-sand'
        : 'text-white/80 font-medium hover:bg-white/10 hover:text-white'
    }`;

  // ── Faixa 2: pill de esporte ──
  const sportCls = (active: boolean) =>
    `flex items-center gap-[7px] h-[30px] px-[13px] rounded-full text-[12.5px] transition-colors ${
      active
        ? 'bg-white text-forest font-semibold hover:bg-white'
        : 'text-white/80 font-medium hover:bg-white/10 hover:text-white'
    }`;

  // ── Faixa 2: sub-seção do produto ativo ──
  const subCls = (active: boolean) =>
    `flex items-center gap-[7px] h-[30px] px-[11px] rounded-lg text-[12px] transition-colors ${
      active
        ? 'bg-white/10 text-white font-semibold'
        : 'text-white/75 font-medium hover:bg-white/10 hover:text-white'
    }`;

  return (
    <>
    <nav className={`bg-forest sticky top-0 z-50 ${className ?? ''}`}>
      {/* ─────────── Faixa 1 — produto, conta ─────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="h-[52px] md:h-[60px] flex items-center justify-between gap-4 sm:gap-6">
          {/* Esquerda: logo (+ voltar / título quando a rota pede) */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(user ? '/inicio' : '/')}
              className="flex items-center hover:opacity-80 transition-opacity shrink-0"
              aria-label={tComum('nav.inicio')}
            >
              {/* Fundo forest → logo reversa (branca). É o arquivo original,
                  sem o filtro `invert hue-rotate-180` que o header claro usava. */}
              <img src="/logo.png" alt="Smart Betting" className="h-5 md:h-[26px] w-auto" />
            </button>

            {showBack && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
                className="-ml-1 h-8 px-2 text-white/80 hover:text-white hover:bg-white/10"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                <span className="text-xs">{tComum('nav.voltar')}</span>
              </Button>
            )}

            {title && (
              <div className="hidden sm:flex items-center min-w-0">
                <span className="text-white/25 mx-2">/</span>
                <span className="text-sm text-white font-medium truncate max-w-[200px]">
                  {title}
                </span>
              </div>
            )}
          </div>

          {/* Centro: seções do produto */}
          <div className={`${semSecoes ? 'hidden' : 'hidden md:flex'} items-center gap-1`}>
            <button type="button" onClick={() => go(nbaActive ? '/home-nba' : '/futebol')} className={sectionCls(analisesActive)}>
              <BarChart3 className="w-[15px] h-[15px]" strokeWidth={analisesActive ? 2.2 : 2} />
              {tComum('nav.analises')}
            </button>

            <button type="button" onClick={() => go('/bets')} className={sectionCls(betinhoActive)}>
              <Bot className="w-[15px] h-[15px]" strokeWidth={betinhoActive ? 2.2 : 2} />
              {tComum('nav.betinho')}
            </button>

            {SHOW_BOLAO_ENTRY_POINTS && (
              <button type="button" onClick={() => go('/bolao')} className={sectionCls(bolaoActive)}>
                <Trophy className="w-[15px] h-[15px]" strokeWidth={bolaoActive ? 2.2 : 2} />
                Bolão
                <span className="inline-flex items-center h-4 px-[5px] rounded bg-amber-400 text-ink text-[9px] font-bold tracking-[0.08em]">
                  2026
                </span>
              </button>
            )}
          </div>

          {/* Direita: assinatura + conta */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* ⚠️ O CHIP SAI NAS TELAS ESTREITAS. Com ele, este bloco mede 319px
                e, somado à logo, empurrava a PÁGINA INTEIRA para rolar na
                horizontal a 320px — a 305px úteis o documento ia a 351px.

                Ele é o único item daqui que não é AÇÃO: diz quanto tempo de
                teste resta, e a mesma informação espera do outro lado do
                botão. Entre perder o aviso e deixar a página rolar de lado,
                perde o aviso. O espanhol tornou isso visível porque
                "Suscribirse" e "Iniciar sesión" são mais largos que "Assinar"
                e "Entrar". */}
            <span className="hidden sm:contents">{futebolActive && <FutebolTrialChip />}</span>

            {user ? (
              <>
                {isPremium && (
                  <button
                    type="button"
                    onClick={() => navigate('/planos')}
                    className="hidden md:flex items-center gap-1.5 h-9 px-3 rounded-[10px] bg-amber-400 hover:bg-amber-300 text-ink text-[12px] font-bold transition-colors"
                  >
                    <Zap className="w-[13px] h-[13px] fill-current" strokeWidth={0} />
                    PREMIUM
                  </button>
                )}

                {/* Desktop: pill + dropdown. Mobile: avatar → /perfil. */}
                <UserNav />
              </>
            ) : (
              // Ordem espelha o estado logado — comercial no meio, conta na
              // ponta: [PREMIUM][Assinar][Entrar] deslogado.
              // Assim o botão âmbar não muda de posição quando o usuário loga.
              //
              // O SELETOR DE IDIOMA abre a fila, e é o único elemento deste
              // cabeçalho que não existe do lado logado — lá ele mora dentro do
              // menu da conta. Aqui ele precisa de lugar próprio porque aquele
              // menu não renderiza sem usuário, e quem mais precisa do espanhol
              // chega assim. Primeiro na ordem e discreto no peso: encontrável
              // sem disputar com as duas ações que o negócio quer em destaque.
              <div className="flex items-center gap-2">
                <SeletorDeIdiomaCompacto />
                {!semAssinar && (
                  <Button
                    size="sm"
                    onClick={() => navigate('/planos')}
                    className="h-9 px-3 rounded-[10px] bg-amber-400 hover:bg-amber-300 text-ink text-xs font-bold"
                  >
                    <Zap className="w-3 h-3 mr-1 fill-current" strokeWidth={0} />
                    {tComum('acoes.assinar')}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/auth')}
                  className="h-9 text-xs text-white/80 hover:text-white hover:bg-white/10"
                >
                  {/* ⚠️ NO ESTREITO O "ENTRAR" FICA SÓ COM O ÍCONE. Os dois
                      botões mais o seletor somam 319px numa barra de 273, e era
                      isso que punha a página inteira para rolar de lado a 320px.
                      O ícone de porta é reconhecível sozinho, e assim nenhuma
                      das duas ações desaparece — só a palavra. */}
                  <LogIn className="w-3 h-3 sm:mr-1" />
                  <span className="hidden sm:inline">{tComum('acoes.entrar')}</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─────────── Faixa 2 — esporte + sub-seções ─────────── */}
      {showBand2 && (
        <div className="hidden md:block border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            {/* Sem pills de esporte (Betinho), as sub-seções encostam à
                esquerda — senão sobra um vão verde no meio da faixa. */}
            <div className={`h-[46px] flex items-center gap-5 ${analisesActive ? 'justify-between' : ''}`}>
              {analisesActive && (
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => go('/futebol')} className={sportCls(futebolActive)}>
                    <IconSoccer className="w-3.5 h-3.5" strokeWidth={futebolActive ? 2.2 : 2} />
                    {tComum('nav.futebol')}
                  </button>
                  <button type="button" onClick={() => go('/home-nba')} className={sportCls(nbaActive)}>
                    <IconBasketball className="w-3.5 h-3.5" strokeWidth={nbaActive ? 2.2 : 2} />
                    {tComum('nav.nba')}
                  </button>
                </div>
              )}

              {/* Direita: sub-seções do produto ativo */}
              <div className="flex items-center gap-0.5">
                {subItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => go(item.href)}
                      className={subCls(isActive(item.href))}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tComum(item.chave)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

        {/* ── Rail mobile: mesmo conteúdo da faixa 2, rolando na horizontal ── */}
        {showBand2 && (
          <div className="md:hidden border-t border-white/10">
            <div className="h-[42px] px-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {analisesActive && (
                <>
                  <button type="button" onClick={() => go('/futebol')} className={`${sportCls(futebolActive)} shrink-0`}>
                    <IconSoccer className="w-3.5 h-3.5" strokeWidth={futebolActive ? 2.2 : 2} />
                    {tComum('nav.futebol')}
                  </button>
                  <button type="button" onClick={() => go('/home-nba')} className={`${sportCls(nbaActive)} shrink-0`}>
                    <IconBasketball className="w-3.5 h-3.5" strokeWidth={nbaActive ? 2.2 : 2} />
                    {tComum('nav.nba')}
                  </button>
                  <span className="w-px h-5 bg-white/15 mx-1.5 shrink-0" />
                </>
              )}
              {subItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    className={`${subCls(isActive(item.href))} shrink-0`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tComum(item.chave)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* ─────────── Tab bar mobile (fixa no rodapé da viewport) ─────────── */}
      {!semTabBar && (
        <MobileTabBar
          analisesActive={analisesActive}
          betinhoActive={betinhoActive}
          bolaoActive={bolaoActive}
          nbaActive={nbaActive}
          perfilActive={path.startsWith('/perfil')}
          onGo={go}
        />
      )}
    </>
  );
}

/**
 * Tab bar do mobile: substitui o hambúrguer. Só os 4 destinos de topo —
 * as sub-seções ficam no rail do header.
 *
 * Some quando o teclado virtual abre? Não: é `fixed`, então em iOS ela sobe
 * junto. Se virar problema, a saída é `env(keyboard-inset-height)`.
 */
function MobileTabBar({
  analisesActive,
  betinhoActive,
  bolaoActive,
  nbaActive,
  perfilActive,
  onGo,
}: {
  analisesActive: boolean;
  betinhoActive: boolean;
  bolaoActive: boolean;
  nbaActive: boolean;
  perfilActive: boolean;
  onGo: (href: string) => void;
}) {
  // A barra do celular é componente próprio e precisa do tradutor dela: os
  // rótulos aqui são os mesmos da faixa do computador, e ficaram em português
  // até uma varredura no navegador pegar. Guarda de catálogo não vê tela que
  // nunca teve chave.
  const { t: tComum } = useTranslation('comum');
  const { user } = useAuth();
  // A barra cobre os últimos 62px da viewport; a classe faz o body reservar
  // esse espaço. Fica no efeito pra sumir junto com a barra (ex.: landings,
  // que não montam o AnalyticsNav).
  useEffect(() => {
    document.body.classList.add('has-tabbar');
    return () => document.body.classList.remove('has-tabbar');
  }, []);

  const itemCls = (active: boolean) =>
    `h-[62px] flex flex-col items-center justify-center gap-1 transition-colors ${
      active ? 'text-forest' : 'text-ink-dim hover:text-forest'
    }`;
  const labelCls = (active: boolean) => `text-[10px] ${active ? 'font-bold' : 'font-medium'}`;

  return (
    <div
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-line"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className={`grid ${SHOW_BOLAO_ENTRY_POINTS ? 'grid-cols-4' : 'grid-cols-3'}`}>
        <button type="button" onClick={() => onGo(nbaActive ? '/home-nba' : '/futebol')} className={itemCls(analisesActive)}>
          <BarChart3 className="w-5 h-5" strokeWidth={analisesActive ? 2.2 : 2} />
          <span className={labelCls(analisesActive)}>{tComum('nav.analises')}</span>
        </button>

        <button type="button" onClick={() => onGo('/bets')} className={itemCls(betinhoActive)}>
          <Bot className="w-5 h-5" strokeWidth={betinhoActive ? 2.2 : 2} />
          <span className={labelCls(betinhoActive)}>{tComum('nav.betinho')}</span>
        </button>

        {SHOW_BOLAO_ENTRY_POINTS && (
          <button type="button" onClick={() => onGo('/bolao')} className={itemCls(bolaoActive)}>
            <Trophy className="w-5 h-5" strokeWidth={bolaoActive ? 2.2 : 2} />
            <span className={labelCls(bolaoActive)}>{tComum('nav.bolao')}</span>
          </button>
        )}

        {/* Leva pra tela cheia `/perfil` — no mobile não há dropdown de conta.
            Deslogado, o destino é o login. */}
        {user ? (
          <button type="button" onClick={() => onGo('/perfil')} className={itemCls(perfilActive)}>
            <CircleUser className="w-5 h-5" strokeWidth={perfilActive ? 2.2 : 2} />
            <span className={labelCls(perfilActive)}>{tComum('nav.perfil')}</span>
          </button>
        ) : (
          <button type="button" onClick={() => onGo('/auth')} className={itemCls(false)}>
            <LogIn className="w-5 h-5" />
            <span className={labelCls(false)}>Entrar</span>
          </button>
        )}
      </div>
    </div>
  );
}
