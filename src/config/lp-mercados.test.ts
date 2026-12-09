import { describe, expect, it } from 'vitest';
import { escreverPreco, precoDaLp, type Mercado, type PrecosDoMercado } from './lp-mercados';

const PRECOS: Record<Mercado, PrecosDoMercado> = {
  br: { lancamento: 39.9, cheio: 49.9 },
  co: { lancamento: 39900, cheio: 49900 },
};

const HOJE = new Date(2026, 11, 8, 12, 0, 0);

describe('o preço da LP por mercado', () => {
  it('escreve real com centavos e peso sem centavos', () => {
    expect(escreverPreco('br', 39.9)).toBe('R$ 39,90');
    expect(escreverPreco('co', 39900)).toBe('$ 39.900 COP');
  });

  it('Brasil: de R$ 49,90 por R$ 39,90, por tempo limitado, sem IVA', () => {
    expect(precoDaLp('br', PRECOS, null, HOJE)).toEqual({
      preco: 'R$ 39,90',
      cheio: 'R$ 49,90',
      promocao: { tipo: 'tempoLimitado' },
      comIva: false,
    });
  });

  it('Colômbia com data: de/por com a data final, IVA incluído', () => {
    expect(precoDaLp('co', PRECOS, '2027-01-31', HOJE)).toEqual({
      preco: '$ 39.900 COP',
      cheio: '$ 49.900 COP',
      promocao: { tipo: 'ate', data: '31/01/2027' },
      comIva: true,
    });
  });

  it('Colômbia SEM data: só o preço, nada de "de/por" (a lei pede a vigência)', () => {
    expect(precoDaLp('co', PRECOS, null, HOJE)).toEqual({
      preco: '$ 39.900 COP',
      cheio: null,
      promocao: null,
      comIva: true,
    });
  });

  it('Colômbia com a data vencida: a promoção some sozinha', () => {
    expect(precoDaLp('co', PRECOS, '2026-12-07', HOJE).cheio).toBeNull();
    // O último dia ainda vale até o fim dele.
    expect(precoDaLp('co', PRECOS, '2026-12-08', HOJE).cheio).toBe('$ 49.900 COP');
  });

  it('sem o preço em peso configurado, não promete preço nenhum', () => {
    const semPeso = { ...PRECOS, co: { lancamento: null, cheio: 49900 } };
    expect(precoDaLp('co', semPeso, '2027-01-31', HOJE)).toEqual({
      preco: null,
      cheio: null,
      promocao: null,
      comIva: true,
    });
  });
});
