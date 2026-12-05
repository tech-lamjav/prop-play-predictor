import { describe, expect, it } from 'vitest';
import { ehContaColombiana, precoEmPeso } from './precos-em-peso';

const PRECOS = { entrada: 16900, essencial: 42900 };

describe('o preço que a conta colombiana vê (#568)', () => {
  it('conta colombiana vê o preço em peso do plano', () => {
    expect(precoEmPeso('essencial', 'CO', PRECOS)).toBe('42.900');
    expect(precoEmPeso('entrada', 'co', PRECOS)).toBe('16.900');
  });

  it('conta de outro país não vê preço em peso', () => {
    expect(precoEmPeso('essencial', 'BR', PRECOS)).toBeNull();
    expect(precoEmPeso('essencial', undefined, PRECOS)).toBeNull();
  });

  it('sem preço configurado, a tela mostra o preço em real', () => {
    // O servidor, sem o preço em peso, recusa o checkout: a tela não promete
    // um preço que ninguém cobra.
    expect(precoEmPeso('essencial', 'CO', { entrada: 16900, essencial: null })).toBeNull();
    expect(precoEmPeso('completo', 'CO', PRECOS)).toBeNull();
  });

  it('o país é o declarado, em qualquer caixa', () => {
    expect(ehContaColombiana(' co ')).toBe(true);
    expect(ehContaColombiana('PE')).toBe(false);
    expect(ehContaColombiana(null)).toBe(false);
  });
});
