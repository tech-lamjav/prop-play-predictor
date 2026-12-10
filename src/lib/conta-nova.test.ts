import { describe, expect, it } from 'vitest';
import { ehContaNova } from './conta-nova';

/**
 * O que este arquivo protege (#608): que o cadastro pelo Google volte a ser
 * reconhecido como cadastro — mesmo com a linha em `users` já criada pelo
 * gatilho da migration 164 — e que login de conta antiga não vire cadastro.
 */

describe('ehContaNova', () => {
  it('primeiro login, segundos depois de a conta nascer: é nova', () => {
    expect(ehContaNova({ created_at: '2026-12-09T10:00:00Z', last_sign_in_at: '2026-12-09T10:00:02Z' })).toBe(true);
  });

  it('login dias depois de a conta nascer: não é nova', () => {
    expect(ehContaNova({ created_at: '2026-11-01T10:00:00Z', last_sign_in_at: '2026-12-09T10:00:00Z' })).toBe(false);
  });

  it('conta que nunca tinha entrado é nova', () => {
    expect(ehContaNova({ created_at: '2026-12-09T10:00:00Z', last_sign_in_at: null })).toBe(true);
  });

  it('sem data de criação legível, não é tratada como nova', () => {
    expect(ehContaNova({ created_at: null, last_sign_in_at: '2026-12-09T10:00:00Z' })).toBe(false);
  });
});
