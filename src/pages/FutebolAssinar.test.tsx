import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FutebolAssinar from './FutebolAssinar';

/**
 * O que este arquivo protege: quem chega da LP de anúncio (`?lp=`) cai direto
 * no checkout do Essencial, com o país do mercado na conta, e depois do
 * pagamento passa pelo onboarding (#598).
 */

const mocks = vi.hoisted(() => {
  // O id do preço é lido quando o módulo carrega.
  import.meta.env.VITE_STRIPE_PRICE_ID_FUTEBOL = 'price_futebol';
  return {
    navigate: vi.fn(),
    capture: vi.fn(),
    user: null as { id: string; user_metadata?: Record<string, unknown> } | null,
    access: undefined as Record<string, unknown> | undefined,
    criarCheckout: vi.fn(),
    irAoCheckout: vi.fn(),
    verificar: vi.fn(),
    garantirPais: vi.fn(),
  };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock('@posthog/react', () => ({ usePostHog: () => ({ capture: mocks.capture }) }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: mocks.user, isLoading: false }) }));
vi.mock('@/hooks/use-futebol-data', () => ({
  useFutebolAccess: () => ({ data: mocks.access, refetch: vi.fn() }),
}));
vi.mock('@/services/stripe.service', () => ({
  stripeService: {
    createCheckoutSession: mocks.criarCheckout,
    redirectToCheckout: mocks.irAoCheckout,
    verifySession: mocks.verificar,
  },
}));
vi.mock('@/lib/pais-da-conta', () => ({ garantirPaisDaConta: mocks.garantirPais }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => ({}) }));
vi.mock('@/components/AnalyticsNav', () => ({ default: () => null }));
vi.mock('@/components/Seo', () => ({ Seo: () => null }));

const COM_TESTE = { state: 'none', unlocked: false, teste_disponivel: true, days_left: null };

function abrir(endereco: string) {
  return render(
    <MemoryRouter initialEntries={[endereco]}>
      <FutebolAssinar />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
  mocks.user = { id: 'u1' };
  mocks.access = COM_TESTE;
  mocks.criarCheckout.mockResolvedValue({ sessionId: 'cs_1', url: 'https://checkout.stripe.test/cs_1' });
  mocks.garantirPais.mockResolvedValue(undefined);
});

describe('/futebol/assinar vindo da LP (#598)', () => {
  it('abre o checkout do Essencial sozinho, com o país do mercado e o evento', async () => {
    abrir('/futebol/assinar?lp=co-risco');
    await waitFor(() => expect(mocks.irAoCheckout).toHaveBeenCalledWith('https://checkout.stripe.test/cs_1'));
    expect(mocks.garantirPais).toHaveBeenCalledWith(expect.anything(), 'CO');
    expect(mocks.criarCheckout).toHaveBeenCalledTimes(1);
    expect(mocks.criarCheckout).toHaveBeenCalledWith('price_futebol', 'futebol');
    expect(mocks.capture).toHaveBeenCalledWith('lp_checkout_iniciado', {
      slug: 'co-risco',
      mercado: 'co',
      headline: 'risco',
      com_teste: true,
    });
    expect(sessionStorage.getItem('sb_lp_checkout')).toBe('co-risco');
  });

  it('a LP do Brasil sugere o Brasil', async () => {
    abrir('/futebol/assinar?lp=br-dados');
    await waitFor(() => expect(mocks.garantirPais).toHaveBeenCalledWith(expect.anything(), 'BR'));
  });

  it('espera saber se a conta tem direito ao teste antes de abrir', async () => {
    mocks.access = undefined;
    abrir('/futebol/assinar?lp=co-dados');
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.criarCheckout).not.toHaveBeenCalled();
  });

  it('sem conta, manda ao cadastro com o destino e o país do mercado', async () => {
    mocks.user = null;
    abrir('/futebol/assinar?lp=co-dados');
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.criarCheckout).not.toHaveBeenCalled();
    screen.getByRole('button', { name: /criar conta/i }).click();
    expect(mocks.navigate).toHaveBeenCalledWith('/auth', {
      state: { from: { pathname: '/futebol/assinar', search: '?lp=co-dados' }, pais: 'CO' },
    });
  });

  it('sem `lp`, ou com uma LP que não existe, a página não abre o checkout sozinha', async () => {
    abrir('/futebol/assinar');
    abrir('/futebol/assinar?lp=mais-razoes');
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.criarCheckout).not.toHaveBeenCalled();
  });

  it('quem volta do Stripe cancelando não é mandado de novo ao checkout', async () => {
    abrir('/futebol/assinar?canceled=true&lp=co-dados');
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.criarCheckout).not.toHaveBeenCalled();
  });

  it('o CTA de teste do site abre o checkout sozinho, sem impor país (#601)', async () => {
    abrir('/futebol/assinar?comecar=home');
    await waitFor(() => expect(mocks.irAoCheckout).toHaveBeenCalled());
    expect(mocks.garantirPais).not.toHaveBeenCalled();
    expect(mocks.capture).toHaveBeenCalledWith('site_checkout_iniciado', { pagina: 'home', com_teste: true });
    expect(sessionStorage.getItem('sb_lp_checkout')).toBe('site:home');
  });

  it('sem conta, o CTA do site manda ao cadastro e volta ao checkout', async () => {
    mocks.user = null;
    abrir('/futebol/assinar?comecar=futebol-comecar');
    screen.getByRole('button', { name: /criar conta/i }).click();
    expect(mocks.navigate).toHaveBeenCalledWith('/auth', {
      state: { from: { pathname: '/futebol/assinar', search: '?comecar=futebol-comecar' } },
    });
  });

  it('pago, quem veio do site vai ao onboarding com a etiqueta do site', async () => {
    sessionStorage.setItem('sb_lp_checkout', 'site:home');
    mocks.verificar.mockResolvedValue({ verified: true, status: 'complete' });
    abrir('/futebol/assinar?success=true&session_id=cs_1');
    await waitFor(
      () =>
        expect(mocks.navigate).toHaveBeenCalledWith(
          '/onboarding?src=site-futebol&return=%2Ffutebol%2Foportunidades',
        ),
      { timeout: 3000 },
    );
  });

  it('pago, quem veio da LP vai ao onboarding e depois ao produto', async () => {
    sessionStorage.setItem('sb_lp_checkout', 'co-dados');
    mocks.verificar.mockResolvedValue({ verified: true, status: 'complete' });
    abrir('/futebol/assinar?success=true&session_id=cs_1');
    await waitFor(
      () =>
        expect(mocks.navigate).toHaveBeenCalledWith(
          '/onboarding?src=lp-futebol&return=%2Ffutebol%2Foportunidades',
        ),
      { timeout: 3000 },
    );
  });

  it('pago, a volta da LP não é atropelada por uma segunda verificação (E2E #602)', async () => {
    // No staging o efeito da volta rodou duas vezes: a primeira consumia a
    // origem e mandava ao onboarding, a segunda já não achava nada e mandava
    // às oportunidades, por último. Aqui a página é redesenhada no meio da
    // verificação, que é o que dispara o efeito de novo.
    sessionStorage.setItem('sb_lp_checkout', 'br-dados');
    let liberar: (v: { verified: boolean; status: string }) => void = () => {};
    mocks.verificar.mockImplementation(
      () => new Promise((r) => { liberar = r; }),
    );
    const { rerender } = abrir('/futebol/assinar?success=true&session_id=cs_1');
    await waitFor(() => expect(mocks.verificar).toHaveBeenCalled());
    rerender(
      <MemoryRouter initialEntries={['/futebol/assinar?success=true&session_id=cs_1']}>
        <FutebolAssinar />
      </MemoryRouter>,
    );
    mocks.verificar.mockResolvedValue({ verified: true, status: 'complete' });
    liberar({ verified: true, status: 'complete' });
    await waitFor(
      () =>
        expect(mocks.navigate).toHaveBeenCalledWith(
          '/onboarding?src=lp-futebol&return=%2Ffutebol%2Foportunidades',
        ),
      { timeout: 3000 },
    );
    await new Promise((r) => setTimeout(r, 1500));
    expect(mocks.navigate).not.toHaveBeenCalledWith('/futebol/oportunidades');
  });

  it('pago, sem vir da LP, vai direto às oportunidades', async () => {
    mocks.verificar.mockResolvedValue({ verified: true, status: 'complete' });
    abrir('/futebol/assinar?success=true&session_id=cs_1');
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/futebol/oportunidades'), {
      timeout: 3000,
    });
  });
});
