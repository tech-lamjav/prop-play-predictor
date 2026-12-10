import { describe, expect, it } from 'vitest';
import { escreverPreco, precoDaLp, type Mercado, type PrecosDoMercado } from './lp-mercados';

const PRECOS: Record<Mercado, PrecosDoMercado> = {
  br: { lancamento: 39.9, cheio: 49.9 },
  co: { lancamento: 39900, cheio: 49900 },
};

describe('o preço da LP por mercado', () => {
  it('escreve real com centavos e peso sem centavos', () => {
    expect(escreverPreco('br', 39.9)).toBe('R$ 39,90');
    expect(escreverPreco('co', 39900)).toBe('$ 39.900 COP');
  });

  it('Brasil: de R$ 49,90 por R$ 39,90, por tempo limitado, sem IVA', () => {
    expect(precoDaLp('br', PRECOS)).toEqual({
      preco: 'R$ 39,90',
      cheio: 'R$ 49,90',
      promocao: { tipo: 'tempoLimitado' },
      comIva: false,
    });
  });

  it('Colômbia: de $ 49.900 por $ 39.900, por tempo limitado, IVA incluído', () => {
    expect(precoDaLp('co', PRECOS)).toEqual({
      preco: '$ 39.900 COP',
      cheio: '$ 49.900 COP',
      promocao: { tipo: 'tempoLimitado' },
      comIva: true,
    });
  });

  it('sem desconto, não há promoção', () => {
    const semDesconto = { ...PRECOS, br: { lancamento: 49.9, cheio: 49.9 } };
    expect(precoDaLp('br', semDesconto)).toEqual({ preco: 'R$ 49,90', cheio: null, promocao: null, comIva: false });
  });

  it('sem o preço em peso configurado, não promete preço nenhum', () => {
    const semPeso = { ...PRECOS, co: { lancamento: null, cheio: 49900 } };
    expect(precoDaLp('co', semPeso)).toEqual({ preco: null, cheio: null, promocao: null, comIva: true });
  });
});
