import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AceiteDosTermos from './AceiteDosTermos';

/**
 * O que este arquivo protege (#607): que quem chega pelo Google sem aceite só
 * passe aceitando, siga para onde ia, e possa tentar de novo se gravar falhar.
 */

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  updateUser: vi.fn(async () => ({ error: null as unknown })),
  signOut: vi.fn(async () => ({ error: null })),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

vi.mock('@/integrations/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { user_metadata: {} } } }),
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
    },
  }),
}));

function abrir(from?: { pathname: string; search?: string }) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/auth/aceite', state: from ? { from } : null }]}>
      <AceiteDosTermos />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

describe('AceiteDosTermos', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.updateUser.mockReset().mockResolvedValue({ error: null });
    mocks.signOut.mockClear();
  });

  it('"Continuar" só libera com a caixa; aceitando, grava e segue para o destino', async () => {
    const user = abrir({ pathname: '/bolao/entrar/ABC', search: '?x=1' });
    const continuar = screen.getByRole('button', { name: 'Continuar' });
    expect(continuar).toBeDisabled();

    await user.click(screen.getByRole('checkbox'));
    await user.click(continuar);

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/bolao/entrar/ABC?x=1', { replace: true }));
    expect(mocks.updateUser).toHaveBeenCalledWith({
      data: expect.objectContaining({ terms_version: expect.any(String), terms_accepted_at: expect.any(String) }),
    });
  });

  it('destino inválido cai no onboarding de conta nova', async () => {
    const user = abrir({ pathname: '//malicioso.com' });
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/onboarding?src=signup', { replace: true }));
  });

  it('se gravar falhar, fica na tela para tentar de novo', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.updateUser.mockResolvedValue({ error: new Error('rede') });
    const user = abrir();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
    expect(mocks.navigate).not.toHaveBeenCalled();
    erro.mockRestore();
  });

  it('"Sair" encerra a sessão e volta para a tela de entrar', async () => {
    const user = abrir();
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth', { replace: true }));
    expect(mocks.signOut).toHaveBeenCalled();
  });
});
