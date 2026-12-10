import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LandingEcossistema from './LandingEcossistema';

/**
 * O que este arquivo protege: o CTA de teste da "/" leva ao checkout do
 * Essencial com os 3 dias, pelo mesmo caminho da LP de anúncio, e a FAQ fala o
 * modelo atual do teste (#601).
 */

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  capture: vi.fn(),
  user: null as { id: string } | null,
  seo: null as Record<string, unknown> | null,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@posthog/react', () => ({ usePostHog: () => ({ capture: mocks.capture }) }));
vi.mock('@/components/Seo', async (original) => ({
  ...(await original<typeof import('@/components/Seo')>()),
  Seo: (props: Record<string, unknown>) => {
    mocks.seo = props;
    return null;
  },
}));

function abrir() {
  return render(
    <MemoryRouter>
      <LandingEcossistema />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.capture.mockReset();
  mocks.user = null;
});

describe('"/" · o CTA de teste (#601)', () => {
  it('sem conta, "3 dias grátis" leva ao cadastro e de lá ao checkout do teste', async () => {
    abrir();
    await userEvent.click(screen.getByRole('button', { name: '3 dias grátis' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/auth', {
      state: { from: { pathname: '/futebol/assinar', search: '?comecar=home' } },
    });
    expect(mocks.capture).toHaveBeenCalledWith('site_cta_click', { pagina: 'home', posicao: 'nav', logado: false });
  });

  it('logado, vai direto ao checkout', async () => {
    mocks.user = { id: 'u1' };
    abrir();
    await userEvent.click(screen.getByRole('button', { name: '3 dias grátis' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/futebol/assinar?comecar=home');
  });

  it('a FAQ "O que é grátis?" fala do teste com cartão, na tela e no dado estruturado', () => {
    abrir();
    const resposta = /3 dias grátis no plano Essencial: você cadastra o cartão/;
    expect(screen.getByText(resposta)).toBeInTheDocument();
    expect(JSON.stringify(mocks.seo?.jsonLd)).toMatch(resposta);
  });
});
