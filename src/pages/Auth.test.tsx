import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Auth from './Auth';
import { VERSAO_DOS_TERMOS } from '@/lib/aceite-dos-termos';

/**
 * O que este arquivo protege (#604): que ninguém crie conta sem marcar a caixa
 * de aceite dos termos, e que o aceite vá gravado na conta junto do cadastro.
 */

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signUp: vi.fn(async () => ({ error: null })),
  signInWithOAuth: vi.fn(async () => ({ error: null })),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

vi.mock('@/integrations/supabase/client', () => ({
  createClient: () => ({
    auth: {
      signUp: mocks.signUp,
      signInWithOAuth: mocks.signInWithOAuth,
      getUser: async () => ({ data: { user: null } }),
    },
    from: () => ({ upsert: async () => ({ error: null }) }),
  }),
}));

vi.mock('@posthog/react', () => ({ usePostHog: () => null }));

function abrirCadastro() {
  render(
    <MemoryRouter initialEntries={['/auth']}>
      <Auth />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function irParaCriarConta(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('tab', { name: 'Criar conta' }));
  return screen.getByRole('tabpanel');
}

describe('Auth — aceite dos termos no cadastro', () => {
  beforeEach(() => {
    mocks.signUp.mockClear();
    mocks.signInWithOAuth.mockClear();
    mocks.navigate.mockReset();
  });

  it('a caixa vem desmarcada e "Criar conta" fica desativado até marcar', async () => {
    const user = abrirCadastro();
    const painel = await irParaCriarConta(user);

    const caixa = within(painel).getByRole('checkbox');
    const criar = within(painel).getByRole('button', { name: 'Criar conta' });
    expect(caixa).not.toBeChecked();
    expect(criar).toBeDisabled();

    await user.click(caixa);
    expect(caixa).toBeChecked();
    expect(criar).toBeEnabled();
  });

  it('os links levam aos termos e à privacidade, em outra aba', async () => {
    const user = abrirCadastro();
    const painel = await irParaCriarConta(user);

    const termos = within(painel).getByRole('link', { name: 'Termos de Uso' });
    const privacidade = within(painel).getByRole('link', { name: 'Política de Privacidade' });
    expect(termos).toHaveAttribute('href', '/termos');
    expect(privacidade).toHaveAttribute('href', '/privacidade');
    expect(termos).toHaveAttribute('target', '_blank');
    expect(privacidade).toHaveAttribute('target', '_blank');
  });

  it('o cadastro leva a data e a versão do aceite nos dados da conta', async () => {
    const user = abrirCadastro();
    const painel = await irParaCriarConta(user);

    await user.type(within(painel).getByLabelText(/Nome completo/i), 'Fulana');
    await user.type(within(painel).getByLabelText(/E-mail/i), 'fulana@exemplo.com');
    for (const campo of painel.querySelectorAll('input[type="password"]')) {
      await user.type(campo as HTMLElement, 'segredo123');
    }
    await user.type(within(painel).getByPlaceholderText('(11) 99999-9999'), '11999999999');
    await user.click(within(painel).getByRole('checkbox'));
    await user.click(within(painel).getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(mocks.signUp).toHaveBeenCalledTimes(1));
    const dados = (mocks.signUp.mock.calls[0] as any)[0].options.data;
    expect(dados.terms_version).toBe(VERSAO_DOS_TERMOS);
    expect(Number.isNaN(Date.parse(dados.terms_accepted_at))).toBe(false);
    expect(dados.country).toBeTruthy();
  });

  it('o Google da aba Criar conta funciona como o da aba Entrar: sem caixa antes', async () => {
    // Conta nova pelo Google aceita os termos na volta, na tela de aceite.
    const user = abrirCadastro();
    const painel = await irParaCriarConta(user);

    const google = within(painel).getByRole('button', { name: 'Continuar com o Google' });
    expect(within(painel).getByRole('checkbox')).not.toBeChecked();
    expect(google).toBeEnabled();
    await user.click(google);

    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalled());
  });

  it('a caixa fica no fim do formulário, logo antes de "Criar conta"', async () => {
    const user = abrirCadastro();
    const painel = await irParaCriarConta(user);

    const caixa = within(painel).getByRole('checkbox');
    const google = within(painel).getByRole('button', { name: 'Continuar com o Google' });
    const criar = within(painel).getByRole('button', { name: 'Criar conta' });
    const nome = within(painel).getByLabelText(/Nome completo/i);
    const depois = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(depois(google, caixa)).toBe(true);
    expect(depois(nome, caixa)).toBe(true);
    expect(depois(caixa, criar)).toBe(true);
  });

  it('o Google da aba Entrar não tem caixa', async () => {
    const user = abrirCadastro();
    const painel = screen.getByRole('tabpanel');

    expect(within(painel).queryByRole('checkbox')).not.toBeInTheDocument();
    const google = within(painel).getByRole('button', { name: 'Continuar com o Google' });
    expect(google).toBeEnabled();
    await user.click(google);

    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalled());
  });

  it('a frase solta dos termos some na aba Criar conta', async () => {
    const user = abrirCadastro();
    expect(screen.getByText('Ao continuar você concorda com os termos de uso.')).toBeInTheDocument();
    await irParaCriarConta(user);
    expect(screen.queryByText('Ao continuar você concorda com os termos de uso.')).not.toBeInTheDocument();
  });
});

describe('Auth — quem vem de um CTA de teste grátis (#602)', () => {
  it('abre direto em "Criar conta", com o país do mercado, e não promete "sem cartão"', () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/auth',
            state: { from: { pathname: '/futebol/assinar', search: '?lp=co-dados' }, pais: 'CO' },
          },
        ]}
      >
        <Auth />
      </MemoryRouter>,
    );
    expect(screen.getByRole('tab', { name: 'Criar conta' })).toHaveAttribute('aria-selected', 'true');
    expect(document.body).not.toHaveTextContent(/sem cartão/i);
  });

  it('quem chega sem destino de teste continua abrindo em "Entrar"', () => {
    abrirCadastro();
    expect(screen.getByRole('tab', { name: 'Entrar' })).toHaveAttribute('aria-selected', 'true');
  });
});
