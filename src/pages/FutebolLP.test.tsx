import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import FutebolLP from './FutebolLP';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), capture: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/hooks/use-scroll-depth-pixel', () => ({ useScrollDepthPixel: () => undefined }));
vi.mock('@/components/Seo', () => ({ Seo: () => null }));
vi.mock('@posthog/react', () => ({ usePostHog: () => ({ capture: mocks.capture }) }));

// A landing é de futebol: quem se cadastra por aqui cai no checkout do teste
// de 3 dias pelo mesmo caminho da LP de anúncio (#601), e o onboarding vem
// depois do pagamento. O destino viaja no endereço, então ele é parte da asserção.
const RECADO = {
  from: { pathname: '/futebol/assinar', search: '?comecar=futebol-comecar' },
};

describe('FutebolLP — para onde o CTA manda', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
  });

  it('o CTA do cadastro carrega o onboarding do futebol como destino', async () => {
    render(
      <MemoryRouter>
        <FutebolLP />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole('button', { name: /Criar conta — 3 dias grátis/i }));

    expect(mocks.navigate).toHaveBeenCalledWith('/auth', { state: RECADO });
  });

  // São três CTAs de cadastro na página (topo, meio e fecho) e todos passam pelo
  // mesmo lugar. O teste percorre os três: um que ficasse para trás mandaria a
  // pessoa para o hub sem ninguém perceber.
  it('os três CTAs de cadastro mandam o mesmo recado', async () => {
    render(
      <MemoryRouter>
        <FutebolLP />
      </MemoryRouter>,
    );

    const ctas = screen.getAllByRole('button', {
      name: /Começar Grátis|Criar conta — 3 dias grátis|Começar grátis/i,
    });
    expect(ctas).toHaveLength(3);

    const posicoes: unknown[] = [];
    for (const cta of ctas) {
      mocks.navigate.mockReset();
      mocks.capture.mockReset();
      await userEvent.click(cta);
      expect(mocks.navigate).toHaveBeenCalledWith('/auth', { state: RECADO });
      posicoes.push(mocks.capture.mock.calls[0]?.[1]?.posicao);
    }
    // Cada clique grava a página e a posição.
    expect(posicoes).toEqual(['nav', 'hero', 'final']);
  });

  it('não promete "segue free" a quem cancela no teste', () => {
    render(
      <MemoryRouter>
        <FutebolLP />
      </MemoryRouter>,
    );
    expect(document.body).not.toHaveTextContent(/segue free/i);
  });
});
