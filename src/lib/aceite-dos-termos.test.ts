import { describe, expect, it, vi } from 'vitest';
import {
  INICIO_DO_ACEITE,
  VERSAO_DOS_TERMOS,
  dadosDoAceite,
  gravarAceite,
  precisaAceitar,
} from './aceite-dos-termos';

/**
 * O que este arquivo protege (#604): que toda conta nova tenha a prova de que
 * aceitou os termos — quando e qual versão — sem incomodar quem já era cliente
 * e sem que uma falha ao gravar derrube o login.
 */

const DEPOIS = new Date(Date.parse(INICIO_DO_ACEITE) + 60_000).toISOString();
const ANTES = new Date(Date.parse(INICIO_DO_ACEITE) - 60_000).toISOString();
const ACEITE = { terms_accepted_at: '2026-12-10T12:00:00.000Z', terms_version: VERSAO_DOS_TERMOS };

describe('precisaAceitar', () => {
  it('conta nova sem aceite precisa aceitar', () => {
    expect(precisaAceitar({ created_at: DEPOIS, user_metadata: {} })).toBe(true);
    expect(precisaAceitar({ created_at: DEPOIS, user_metadata: null })).toBe(true);
  });

  it('conta antiga não é incomodada', () => {
    expect(precisaAceitar({ created_at: ANTES, user_metadata: {} })).toBe(false);
  });

  it('conta com aceite gravado não precisa, de qualquer versão', () => {
    expect(precisaAceitar({ created_at: DEPOIS, user_metadata: ACEITE })).toBe(false);
    expect(
      precisaAceitar({ created_at: DEPOIS, user_metadata: { terms_accepted_at: ACEITE.terms_accepted_at, terms_version: '2020-01-01' } }),
    ).toBe(false);
  });

  it('metadado vazio, de outro tipo ou ilegível conta como sem aceite', () => {
    for (const quando of ['', '   ', 123, true, 'ontem', null]) {
      expect(precisaAceitar({ created_at: DEPOIS, user_metadata: { terms_accepted_at: quando } })).toBe(true);
    }
  });

  it('sem data de criação legível, na dúvida não barra', () => {
    expect(precisaAceitar({ created_at: null, user_metadata: {} })).toBe(false);
    expect(precisaAceitar({ created_at: 'xx', user_metadata: {} })).toBe(false);
  });
});

describe('dadosDoAceite', () => {
  it('traz a versão vigente e o instante recebido', () => {
    expect(dadosDoAceite(new Date('2026-12-10T12:00:00Z'))).toEqual({
      terms_accepted_at: '2026-12-10T12:00:00.000Z',
      terms_version: VERSAO_DOS_TERMOS,
    });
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

describe('gravarAceite', () => {
  it('grava data e versão na conta sem aceite', async () => {
    const { supabase, updateUser } = clienteFalso({ country: 'CO' });
    expect(await gravarAceite(supabase, new Date('2026-12-10T12:00:00Z'))).toBe(true);
    expect(updateUser).toHaveBeenCalledWith({ data: ACEITE });
  });

  it('nunca sobrescreve um aceite já gravado', async () => {
    const { supabase, updateUser } = clienteFalso({ terms_accepted_at: '2026-12-09T08:00:00Z', terms_version: '2026-03-23' });
    expect(await gravarAceite(supabase)).toBe(true);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('falha do updateUser vira falso, sem lançar', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = clienteFalso({}, new Error('rede'));
    expect(await gravarAceite(supabase)).toBe(false);
    erro.mockRestore();
  });

  it('exceção no cliente vira falso, sem lançar', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const supabase = {
      auth: { getUser: vi.fn().mockRejectedValue(new Error('boom')), updateUser: vi.fn() },
    };
    expect(await gravarAceite(supabase)).toBe(false);
    erro.mockRestore();
  });

  it('sem sessão, não grava', async () => {
    const { supabase, updateUser } = clienteFalso(null);
    expect(await gravarAceite(supabase)).toBe(false);
    expect(updateUser).not.toHaveBeenCalled();
  });
});
