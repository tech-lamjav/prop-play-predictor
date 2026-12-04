import { describe, expect, it } from 'vitest';
import {
  bimestreDe,
  bimestresAte,
  ivaDoBimestre,
  type PagamentoEmPeso,
} from './crm-colombia';

// ============================================================================
// O bimestre da DIAN (#569)
// ============================================================================
// É o número que os sócios copiam para a declaração do IVA. Os dois erros
// caros: declarar a menos (multa na Colômbia) e declarar a mais (dinheiro
// jogado fora). Por isso cada regra de soma tem o seu teste.
// ============================================================================

const pagamento = (over: Partial<PagamentoEmPeso> = {}): PagamentoEmPeso => ({
  id: 'p1',
  userId: 'u1',
  pagoEm: '2027-01-10',
  valorOriginal: 42900,
  ivaOriginal: 6849.58,
  valorEmReais: 73.64,
  estornadoEm: null,
  ...over,
});

describe('o bimestre de um dia', () => {
  it('os bimestres da DIAN são jan-fev, mar-abr, ... nov-dez', () => {
    expect(bimestreDe('2027-01-01')).toEqual({ ano: 2027, bimestre: 1 });
    expect(bimestreDe('2027-02-28')).toEqual({ ano: 2027, bimestre: 1 });
    expect(bimestreDe('2027-03-01')).toEqual({ ano: 2027, bimestre: 2 });
    expect(bimestreDe('2026-12-31')).toEqual({ ano: 2026, bimestre: 6 });
  });

  it('a lista para escolher vem do mais recente para o mais antigo', () => {
    expect(bimestresAte({ ano: 2027, bimestre: 1 }, 3)).toEqual([
      { ano: 2027, bimestre: 1 },
      { ano: 2026, bimestre: 6 },
      { ano: 2026, bimestre: 5 },
    ]);
  });
});

describe('o IVA do bimestre', () => {
  const JAN_FEV_2027 = { ano: 2027, bimestre: 1 };

  it('soma base e IVA das vendas pagas no bimestre', () => {
    const r = ivaDoBimestre(
      [pagamento(), pagamento({ id: 'p2', pagoEm: '2027-02-20' })],
      JAN_FEV_2027,
    );
    expect(r.vendas).toBe(2);
    expect(r.iva).toBeCloseTo(13699.16, 2);
    // Base é o que o cliente pagou menos o IVA que estava dentro.
    expect(r.base).toBeCloseTo(2 * (42900 - 6849.58), 2);
    expect(r.ivaADeclarar).toBeCloseTo(13699.16, 2);
  });

  it('venda de outro bimestre não entra', () => {
    const r = ivaDoBimestre([pagamento({ pagoEm: '2027-03-01' })], JAN_FEV_2027);
    expect(r.vendas).toBe(0);
    expect(r.iva).toBe(0);
  });

  it('estorno feito no bimestre é descontado do IVA a declarar', () => {
    // A Res. DIAN 51/2018 deixa descontar o IVA devolvido no período em que a
    // devolução aconteceu — mesmo que a venda seja de um bimestre anterior.
    const r = ivaDoBimestre(
      [
        pagamento(),
        pagamento({ id: 'p2', pagoEm: '2026-12-15', estornadoEm: '2027-01-05' }),
      ],
      JAN_FEV_2027,
    );
    expect(r.vendas).toBe(1);
    expect(r.estornos).toBe(1);
    expect(r.ivaEstornado).toBeCloseTo(6849.58, 2);
    expect(r.ivaADeclarar).toBeCloseTo(0, 2);
  });

  it('venda e estorno no mesmo bimestre se anulam', () => {
    const r = ivaDoBimestre(
      [pagamento({ estornadoEm: '2027-01-20' })],
      JAN_FEV_2027,
    );
    expect(r.vendas).toBe(1);
    expect(r.estornos).toBe(1);
    expect(r.ivaADeclarar).toBeCloseTo(0, 2);
  });

  it('estorno maior que o IVA do período não vira IVA negativo a declarar', () => {
    // O saldo vai para os próximos bimestres; aqui só não se declara negativo.
    const r = ivaDoBimestre(
      [pagamento({ pagoEm: '2026-12-15', estornadoEm: '2027-01-05' })],
      JAN_FEV_2027,
    );
    expect(r.ivaADeclarar).toBe(0);
    expect(r.saldoParaProximos).toBeCloseTo(6849.58, 2);
  });

  it('⚠️ bimestre sem venda e sem estorno diz que não se declara', () => {
    const r = ivaDoBimestre([pagamento({ pagoEm: '2027-05-01' })], JAN_FEV_2027);
    expect(r.semMovimento).toBe(true);
  });

  it('bimestre com venda não é "sem movimento"', () => {
    expect(ivaDoBimestre([pagamento()], JAN_FEV_2027).semMovimento).toBe(false);
  });

  it('o total em reais é o que caiu na conta, para conferência', () => {
    const r = ivaDoBimestre(
      [pagamento(), pagamento({ id: 'p2', valorEmReais: 70 })],
      JAN_FEV_2027,
    );
    expect(r.recebidoEmReais).toBeCloseTo(143.64, 2);
  });
});
