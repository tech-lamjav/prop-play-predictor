import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumirOrigemDoCheckout,
  destinoDepoisDoCheckout,
  destinoDoCheckoutDaLp,
  guardarOrigemDoCheckout,
  hrefDoCheckoutDaLp,
  hrefDoCheckoutDoSite,
  lpDoEndereco,
  origemDoSiteDoEndereco,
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

  it('a origem guardada é lida uma vez só, já como a etiqueta do onboarding', () => {
    guardarOrigemDoCheckout({ lp: 'br-dados' });
    expect(consumirOrigemDoCheckout()).toBe('lp-futebol');
    expect(consumirOrigemDoCheckout()).toBeNull();
    guardarOrigemDoCheckout({ site: 'home' });
    expect(consumirOrigemDoCheckout()).toBe('site-futebol');
  });

  it('o CTA de teste do site usa o mesmo checkout, com a página no endereço (#601)', () => {
    expect(hrefDoCheckoutDoSite('home')).toBe('/futebol/assinar?comecar=home');
    expect(origemDoSiteDoEndereco('futebol-comecar')).toBe('futebol-comecar');
    expect(origemDoSiteDoEndereco('qualquer')).toBeNull();
  });

  it('quem veio da LP ou do site passa pelo onboarding antes do produto', () => {
    expect(destinoDepoisDoCheckout('lp-futebol')).toBe(
      '/onboarding?src=lp-futebol&return=%2Ffutebol%2Foportunidades',
    );
    expect(destinoDepoisDoCheckout(null)).toBe('/futebol/oportunidades');
  });
});
