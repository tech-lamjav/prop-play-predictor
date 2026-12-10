import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumirOrigemDoCheckout,
  destinoDepoisDoCheckout,
  destinoDoCheckoutDaLp,
  guardarOrigemDoCheckout,
  hrefDoCheckoutDaLp,
  lpDoEndereco,
  PAIS_DO_MERCADO,
} from './checkout-da-lp';

beforeEach(() => sessionStorage.clear());

describe('da LP ao checkout do Essencial (#598)', () => {
  it('o destino do CTA é a página de assinatura com a LP no endereço', () => {
    expect(destinoDoCheckoutDaLp('co-dados')).toEqual({ pathname: '/futebol/assinar', search: '?lp=co-dados' });
    expect(hrefDoCheckoutDaLp('br-risco')).toBe('/futebol/assinar?lp=br-risco');
  });

  it('o mercado sugere o país da conta, que decide a moeda', () => {
    expect(PAIS_DO_MERCADO).toEqual({ co: 'CO', br: 'BR' });
  });

  it('só aceita LP que existe no endereço', () => {
    expect(lpDoEndereco('co-valor')).toMatchObject({ mercado: 'co', headline: 'valor' });
    expect(lpDoEndereco('mais-razoes')).toBeNull();
    expect(lpDoEndereco(null)).toBeNull();
  });

  it('a origem guardada é lida uma vez só', () => {
    guardarOrigemDoCheckout('br-dados');
    expect(consumirOrigemDoCheckout()?.slug).toBe('br-dados');
    expect(consumirOrigemDoCheckout()).toBeNull();
  });

  it('quem veio da LP passa pelo onboarding antes do produto', () => {
    expect(destinoDepoisDoCheckout(true)).toBe(
      '/onboarding?src=lp-futebol&return=%2Ffutebol%2Foportunidades',
    );
    expect(destinoDepoisDoCheckout(false)).toBe('/futebol/oportunidades');
  });
});
