/**
 * As vendas na Colômbia vistas pelo que a declaração precisa (#565).
 *
 * ============================================================================
 * O bimestre da DIAN (#569)
 * ============================================================================
 * O IVA de quem presta serviço do exterior é declarado a cada dois meses
 * (Res. DIAN 51/2018, art. 14): jan-fev, mar-abr, mai-jun, jul-ago, set-out e
 * nov-dez. Em bimestre sem operação, não se declara.
 *
 * Tudo aqui é em PESO: é a moeda da declaração. O valor em reais aparece só
 * para conferência, porque é o que caiu na conta.
 *
 * ⚠️ O dia de cada pagamento é o de Brasília, como no resto do registro. A
 * Colômbia está duas horas atrás: uma venda feita entre 22h e meia-noite do
 * último dia do bimestre, no horário de lá, cai no bimestre seguinte aqui. É
 * uma diferença de borda, e fica registrada para quem for conferir.
 */

export interface PagamentoEmPeso {
  id: string;
  userId: string;
  /** `YYYY-MM-DD`, o dia em que o dinheiro caiu. */
  pagoEm: string;
  /** O que o cliente pagou, em COP, com o IVA dentro. */
  valorOriginal: number;
  /** Quanto disso é IVA, em COP. */
  ivaOriginal: number;
  /** O que o Stripe creditou em reais. */
  valorEmReais: number;
  /** `YYYY-MM-DD` do estorno, ou nulo. */
  estornadoEm: string | null;
}

export interface Bimestre {
  ano: number;
  /** De 1 (jan-fev) a 6 (nov-dez). */
  bimestre: number;
}

export function bimestreDe(dia: string): Bimestre {
  const ano = Number(dia.slice(0, 4));
  const mes = Number(dia.slice(5, 7));
  return { ano, bimestre: Math.ceil(mes / 2) };
}

function mesmoBimestre(dia: string, b: Bimestre): boolean {
  const d = bimestreDe(dia.slice(0, 10));
  return d.ano === b.ano && d.bimestre === b.bimestre;
}

/** Os `quantos` bimestres até `ate`, do mais recente para o mais antigo. */
export function bimestresAte(ate: Bimestre, quantos: number): Bimestre[] {
  const lista: Bimestre[] = [];
  let { ano, bimestre } = ate;
  for (let i = 0; i < quantos; i++) {
    lista.push({ ano, bimestre });
    bimestre -= 1;
    if (bimestre === 0) {
      bimestre = 6;
      ano -= 1;
    }
  }
  return lista;
}

export interface IvaDoBimestre {
  /** Vendas pagas no bimestre, estornadas depois ou não. */
  vendas: number;
  /** Base (o que o cliente pagou, sem o IVA) das vendas do bimestre, em COP. */
  base: number;
  /** IVA das vendas do bimestre, em COP. */
  iva: number;
  /** Estornos FEITOS no bimestre, de vendas deste ou de bimestres anteriores. */
  estornos: number;
  /** IVA devolvido nesses estornos, em COP. */
  ivaEstornado: number;
  /** O IVA da declaração: o das vendas menos o devolvido, nunca negativo. */
  ivaADeclarar: number;
  /** O que sobrou de IVA devolvido para descontar nos próximos bimestres. */
  saldoParaProximos: number;
  /** O que caiu na conta, em reais, pelas vendas do bimestre. */
  recebidoEmReais: number;
  /** Sem venda e sem estorno: não se declara. */
  semMovimento: boolean;
}

function centavos(x: number): number {
  return Math.round(x * 100) / 100;
}

export function ivaDoBimestre(pagamentos: PagamentoEmPeso[], b: Bimestre): IvaDoBimestre {
  const vendas = pagamentos.filter((p) => mesmoBimestre(p.pagoEm, b));
  /*
   * O estorno é descontado no bimestre em que ACONTECEU, e não no da venda
   * (Res. DIAN 51/2018, art. 17). A venda continua contada no bimestre dela:
   * a declaração daquele período já foi feita com ela.
   */
  const estornos = pagamentos.filter((p) => p.estornadoEm !== null && mesmoBimestre(p.estornadoEm, b));

  const iva = vendas.reduce((t, p) => t + p.ivaOriginal, 0);
  const base = vendas.reduce((t, p) => t + (p.valorOriginal - p.ivaOriginal), 0);
  const ivaEstornado = estornos.reduce((t, p) => t + p.ivaOriginal, 0);
  const liquido = iva - ivaEstornado;

  return {
    vendas: vendas.length,
    base: centavos(base),
    iva: centavos(iva),
    estornos: estornos.length,
    ivaEstornado: centavos(ivaEstornado),
    ivaADeclarar: centavos(Math.max(0, liquido)),
    saldoParaProximos: centavos(Math.max(0, -liquido)),
    recebidoEmReais: centavos(vendas.reduce((t, p) => t + p.valorEmReais, 0)),
    semMovimento: vendas.length === 0 && estornos.length === 0,
  };
}
