import type { Mercado } from '@/config/lp-mercados';
import { findVariant, type LpVariant } from '@/pages/lp/variants';
import { onboardingHref, ONBOARDING_SRC_LP_FUTEBOL } from '@/utils/onboarding-return';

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

const CHAVE = 'sb_lp_checkout';

/** Guarda a LP de origem antes de sair para o Stripe. */
export function guardarOrigemDoCheckout(slug: string): void {
  try {
    sessionStorage.setItem(CHAVE, slug);
  } catch {
    /* sem sessionStorage: a volta só não passa pelo onboarding */
  }
}

/** Lê e apaga a LP de origem guardada. */
export function consumirOrigemDoCheckout(): LpVariant | null {
  try {
    const slug = sessionStorage.getItem(CHAVE);
    sessionStorage.removeItem(CHAVE);
    return lpDoEndereco(slug);
  } catch {
    return null;
  }
}

/**
 * Para onde vai quem acabou de assinar. Quem veio da LP passa pelo onboarding
 * (conectar o Telegram, que é por onde chega o aviso antes da cobrança) e
 * depois cai no produto; o resto vai direto às oportunidades.
 */
export function destinoDepoisDoCheckout(veioDaLp: boolean): string {
  return veioDaLp
    ? onboardingHref(ONBOARDING_SRC_LP_FUTEBOL, '/futebol/oportunidades')
    : '/futebol/oportunidades';
}
