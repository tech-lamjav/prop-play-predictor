import type { Mercado } from '@/config/lp-mercados';
import { findVariant, type LpVariant } from '@/pages/lp/variants';
import {
  onboardingHref,
  ONBOARDING_SRC_LP_FUTEBOL,
  ONBOARDING_SRC_SITE_FUTEBOL,
} from '@/utils/onboarding-return';

// ============================================================================
// Da LP de anúncio ao checkout do Essencial com teste (#598)
// ============================================================================
// Quem clica no CTA da LP não escolhe plano: vai ao cadastro (se precisar) e
// cai no checkout do Essencial com 3 dias de teste, na moeda do mercado.
//
// A intenção viaja no ENDEREÇO (`/futebol/assinar?lp=<slug>`), porque o
// endereço atravessa o cadastro por e-mail (`state.from`) e o login com Google
// (o AuthCallback guarda o destino antes de sair). O slug diz o mercado e a
// headline, então não é preciso carregar mais nada.
//
// A moeda sai do país da conta, que é o que o servidor lê (#574). O mercado só
// SUGERE o país: conta que já tem país fica com ele, e quem declarou Brasil
// paga em real mesmo vindo da LP da Colômbia.
//
// Na volta do Stripe o endereço já não tem o `lp` (a volta é fixa no
// servidor), então a origem fica guardada na aba até o pagamento confirmar.
// ============================================================================

/** O país que o mercado sugere para a conta. */
export const PAIS_DO_MERCADO: Record<Mercado, string> = {
  co: 'CO',
  br: 'BR',
};

const CAMINHO_DO_CHECKOUT = '/futebol/assinar';

/** O destino do CTA no formato do `state.from` da tela de entrar. */
export function destinoDoCheckoutDaLp(slug: string): { pathname: string; search: string } {
  return { pathname: CAMINHO_DO_CHECKOUT, search: `?lp=${encodeURIComponent(slug)}` };
}

export function hrefDoCheckoutDaLp(slug: string): string {
  const { pathname, search } = destinoDoCheckoutDaLp(slug);
  return pathname + search;
}

/** A LP de onde a pessoa veio, se o `?lp=` for de uma LP que existe. */
export function lpDoEndereco(valor: string | null | undefined): LpVariant | null {
  return findVariant(valor ?? undefined) ?? null;
}

/**
 * As páginas do site cujo CTA de teste leva ao mesmo checkout (#601). Não têm
 * mercado no endereço: a moeda segue o país da conta, como em qualquer compra.
 */
export const ORIGENS_DO_SITE = ['home', 'futebol-comecar'] as const;
export type OrigemDoSite = (typeof ORIGENS_DO_SITE)[number];

export function destinoDoCheckoutDoSite(origem: OrigemDoSite): { pathname: string; search: string } {
  return { pathname: CAMINHO_DO_CHECKOUT, search: `?comecar=${origem}` };
}

export function hrefDoCheckoutDoSite(origem: OrigemDoSite): string {
  const { pathname, search } = destinoDoCheckoutDoSite(origem);
  return pathname + search;
}

/** A página do site de onde a pessoa veio, se o `?comecar=` for conhecido. */
export function origemDoSiteDoEndereco(valor: string | null | undefined): OrigemDoSite | null {
  return (ORIGENS_DO_SITE as readonly string[]).includes(valor ?? '') ? (valor as OrigemDoSite) : null;
}

const CHAVE = 'sb_lp_checkout';
const PREFIXO_DO_SITE = 'site:';

/** Guarda de onde veio quem saiu para o Stripe: o slug da LP ou a página do site. */
export function guardarOrigemDoCheckout(origem: { lp: string } | { site: OrigemDoSite }): void {
  try {
    sessionStorage.setItem(CHAVE, 'lp' in origem ? origem.lp : PREFIXO_DO_SITE + origem.site);
  } catch {
    /* sem sessionStorage: a volta só não passa pelo onboarding */
  }
}

/**
 * Lê e apaga a origem guardada, já como a etiqueta do onboarding (`src`).
 * Nulo quando a pessoa não veio de uma LP nem de um CTA de teste do site.
 */
export function consumirOrigemDoCheckout(): string | null {
  try {
    const valor = sessionStorage.getItem(CHAVE);
    sessionStorage.removeItem(CHAVE);
    if (valor?.startsWith(PREFIXO_DO_SITE)) {
      return origemDoSiteDoEndereco(valor.slice(PREFIXO_DO_SITE.length)) ? ONBOARDING_SRC_SITE_FUTEBOL : null;
    }
    return lpDoEndereco(valor) ? ONBOARDING_SRC_LP_FUTEBOL : null;
  } catch {
    return null;
  }
}

/**
 * Para onde vai quem acabou de assinar. Quem veio de uma LP ou de um CTA de
 * teste passa pelo onboarding (conectar o Telegram, que é por onde chega o
 * aviso antes da cobrança) e depois cai no produto; o resto vai direto.
 */
export function destinoDepoisDoCheckout(origemDoOnboarding: string | null): string {
  return origemDoOnboarding
    ? onboardingHref(origemDoOnboarding, '/futebol/oportunidades')
    : '/futebol/oportunidades';
}
