import { describe, expect, it, vi } from 'vitest';
import { garantirPaisDaConta, paisParaGravar } from './pais-da-conta';

/**
 * O que este arquivo protege (#591): que a conta criada pelo Google ganhe um
 * país — sem ele o checkout cobra em real de quem a tela mostrou peso — e que
 * o país que a pessoa já declarou nunca seja trocado por um palpite.
 */

describe('paisParaGravar', () => {
  it('nunca sobrescreve o país que a conta já tem', () => {
    expect(paisParaGravar('BR', 'CO', 'CO')).toBeNull();
    expect(paisParaGravar('CO', null, 'BR')).toBeNull();
  });

  it('usa o país escolhido na tela antes do palpite', () => {
    expect(paisParaGravar(undefined, 'co', 'BR')).toBe('CO');
  });

  it('sem escolha, cai no palpite do fuso', () => {
    expect(paisParaGravar(undefined, null, 'CO')).toBe('CO');
    expect(paisParaGravar('', undefined, 'BR')).toBe('BR');
  });

  it('código que o seletor não conhece não vira país', () => {
    expect(paisParaGravar(undefined, 'XX', 'CO')).toBe('CO');
    expect(paisParaGravar(undefined, null, 'XX')).toBeNull();
  });
});

function clienteFalso(metadata: Record<string, unknown> | null, erro: unknown = null) {
  const updateUser = vi.fn().mockResolvedValue({ error: erro });
  return {
    updateUser,
    supabase: {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: metadata === null ? null : { user_metadata: metadata } } }),
        updateUser,
      },
    },
  };
}

describe('garantirPaisDaConta', () => {
  it('grava o país escolhido na conta sem país', async () => {
    const { supabase, updateUser } = clienteFalso({ full_name: 'Juan' });
    await garantirPaisDaConta(supabase, 'CO');
    expect(updateUser).toHaveBeenCalledWith({ data: { country: 'CO' } });
  });

  it('não toca a conta que já tem país', async () => {
    const { supabase, updateUser } = clienteFalso({ country: 'BR' });
    await garantirPaisDaConta(supabase, 'CO');
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('sem sessão, não faz nada', async () => {
    const { supabase, updateUser } = clienteFalso(null);
    await garantirPaisDaConta(supabase, 'CO');
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('falha ao gravar não derruba o login nem a compra', async () => {
    const { supabase } = clienteFalso({}, new Error('rede'));
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(garantirPaisDaConta(supabase, 'CO')).resolves.toBeUndefined();
    supabase.auth.getUser.mockRejectedValueOnce(new Error('caiu'));
    await expect(garantirPaisDaConta(supabase, 'CO')).resolves.toBeUndefined();
    erro.mockRestore();
  });
});
