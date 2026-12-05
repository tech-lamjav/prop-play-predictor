import { describe, expect, it } from 'vitest';
import {
  emReais,
  formatarMes,
  lerValorDigitado,
  mesesEmAberto,
  montarPagamentos,
  naMoedaOriginal,
  recebidoNaMao,
  recebidoTotal,
  resumirMeses,
  situacaoDaReceita,
  viradaParaOCartao,
  MESES_MOSTRADOS_NA_TELA,
  type PagamentoDoBanco,
} from './crm-receita';

const HOJE = '2026-09-15';

const linha = (over: Partial<PagamentoDoBanco> = {}): PagamentoDoBanco => ({
  id: 'p1',
  competencia: '2026-09-01',
  valor: '39.90',
  origem: 'pix',
  pago_em: '2026-09-03',
  estornado_em: null,
  motivo_do_estorno: null,
  ...over,
});

describe('montarPagamentos', () => {
  it('a competência vira mês, e o dia do pagamento fica separado', () => {
    // Um Pix que cai em 2 de outubro pagando setembro tem competência em
    // setembro e caiu em outubro. Juntar os dois perderia a distinção que
    // responde qual mês está em aberto.
    const [p] = montarPagamentos([linha({ competencia: '2026-09-01', pago_em: '2026-10-02' })]);
    expect(p.mes).toBe('2026-09');
    expect(p.pagoEm).toBe('2026-10-02');
  });

  it('o valor vira número, mesmo vindo como texto do banco', () => {
    // `numeric` chega como string no PostgREST. Somar string concatena, e o
    // total apareceria como "39.9039.90".
    const [p] = montarPagamentos([linha({ valor: '39.90' })]);
    expect(p.valor).toBe(39.9);
  });

  it('do mês mais novo para o mais antigo', () => {
    const meses = montarPagamentos([
      linha({ id: 'a', competencia: '2026-07-01' }),
      linha({ id: 'b', competencia: '2026-09-01' }),
      linha({ id: 'c', competencia: '2026-08-01' }),
    ]).map((p) => p.mes);
    expect(meses).toEqual(['2026-09', '2026-08', '2026-07']);
  });

  it('estorno chega marcado, com o motivo', () => {
    const [p] = montarPagamentos([
      linha({ estornado_em: '2026-09-10T12:00:00Z', motivo_do_estorno: 'lancei no mês errado' }),
    ]);
    expect(p.estornado).toBe(true);
    expect(p.motivoDoEstorno).toBe('lancei no mês errado');
  });
});

describe('recebidoNaMao e recebidoTotal', () => {
  it('soma o que entrou', () => {
    const pagos = montarPagamentos([
      linha({ id: 'a', competencia: '2026-08-01', valor: '39.90' }),
      linha({ id: 'b', competencia: '2026-09-01', valor: '39.90' }),
    ]);
    expect(recebidoNaMao(pagos)).toBeCloseTo(79.8);
    expect(recebidoTotal(pagos)).toBeCloseTo(79.8);
  });

  it('⚠️ dinheiro do gateway NÃO entra no recebido na mão', () => {
    // O defeito que este filtro impede, e ele nasceu com a #457: a ficha
    // passou a carregar pagamento por PESSOA, e o dinheiro do Stripe chega na
    // mesma lista. Sem o filtro, o rótulo "recebido na mão" passaria a incluir
    // o que ninguém recebeu na mão — e é esse número que decide de quem cobrar.
    const pagos = montarPagamentos([
      linha({ id: 'a', competencia: '2026-08-01', valor: '39.90', origem: 'pix' }),
      linha({ id: 'b', competencia: '2026-09-01', valor: '100.00', origem: 'stripe' }),
    ]);
    expect(recebidoNaMao(pagos)).toBeCloseTo(39.9);
    expect(recebidoTotal(pagos)).toBeCloseTo(139.9);
  });

  it('quem só pagou pelo gateway tem zero na mão, e não zero no total', () => {
    const pagos = montarPagamentos([
      linha({ id: 'a', competencia: '2026-09-01', valor: '100.00', origem: 'stripe' }),
    ]);
    expect(recebidoNaMao(pagos)).toBe(0);
    expect(recebidoTotal(pagos)).toBeCloseTo(100);
  });

  it('estornado não conta, nas duas somas', () => {
    // É o ponto de existir estorno: um lançamento errado sai da soma sem sair
    // da tabela. Se contasse, a receita mentiria e ninguém teria como corrigir.
    const pagos = montarPagamentos([
      linha({ id: 'a', competencia: '2026-08-01', valor: '39.90' }),
      linha({
        id: 'b',
        competencia: '2026-09-01',
        valor: '39.90',
        estornado_em: '2026-09-10T12:00:00Z',
      }),
      linha({
        id: 'c',
        competencia: '2026-09-01',
        valor: '100.00',
        origem: 'stripe',
        estornado_em: '2026-09-11T12:00:00Z',
      }),
    ]);
    expect(recebidoNaMao(pagos)).toBeCloseTo(39.9);
    expect(recebidoTotal(pagos)).toBeCloseTo(39.9);
  });

  it('sem pagamento, zero e não NaN', () => {
    expect(recebidoNaMao([])).toBe(0);
    expect(recebidoTotal([])).toBe(0);
  });
});

describe('mesesEmAberto', () => {
  it('o mês corrente é devido', () => {
    // A cobrança é no começo do mês. Quem paga no dia 20 aparece devendo do
    // dia 1º ao 20, e é isso que faz a cobrança acontecer.
    expect(mesesEmAberto('2026-09-01', 39.9, [], HOJE, null)).toEqual(['2026-09']);
  });

  it('⚠️ fatura do cartão NÃO quita mês de assinatura manual', () => {
    // O defeito que a revisão pegou, e ele nasceu quando a ficha passou a
    // carregar pagamento por pessoa: a lista que chega aqui tem as duas
    // origens, e sem filtro uma fatura do Stripe fechava um mês do acordo feito
    // na mão.
    //
    // A consequência era duas telas se desmentindo sobre a mesma pessoa: "em
    // dia" na ficha e "devendo" na fila de inadimplentes, que descarta as
    // linhas sem assinatura de propósito.
    //
    // São dinheiros de acordos diferentes. Quem paga no cartão não está pagando
    // a mensalidade que o sócio combinou por fora.
    const doGateway = montarPagamentos([
      linha({ competencia: '2026-09-01', origem: 'stripe' }),
    ]);
    expect(mesesEmAberto('2026-09-01', 39.9, doGateway, HOJE, null)).toEqual(['2026-09']);
  });

  it('e o dinheiro da mão continua quitando', () => {
    // O outro lado do mesmo guarda: filtrar demais quebraria a cobrança.
    const naMao = montarPagamentos([linha({ competencia: '2026-09-01', origem: 'pix' })]);
    expect(mesesEmAberto('2026-09-01', 39.9, naMao, HOJE, null)).toEqual([]);
  });

  it('o mês pago sai da lista', () => {
    const pagos = montarPagamentos([linha({ competencia: '2026-09-01' })]);
    expect(mesesEmAberto('2026-09-01', 39.9, pagos, HOJE, null)).toEqual([]);
  });

  it('conta todos os meses desde o começo, do mais antigo primeiro', () => {
    expect(mesesEmAberto('2026-07-01', 39.9, [], HOJE, null)).toEqual(['2026-07', '2026-08', '2026-09']);
  });

  it('um mês pago no meio não tira os outros', () => {
    const pagos = montarPagamentos([linha({ competencia: '2026-08-01' })]);
    expect(mesesEmAberto('2026-07-01', 39.9, pagos, HOJE, null)).toEqual(['2026-07', '2026-09']);
  });

  it('pagamento estornado volta a devendo', () => {
    const pagos = montarPagamentos([
      linha({ competencia: '2026-09-01', estornado_em: '2026-09-10T12:00:00Z' }),
    ]);
    expect(mesesEmAberto('2026-09-01', 39.9, pagos, HOJE, null)).toEqual(['2026-09']);
  });

  it('atravessa a virada do ano', () => {
    // Dezembro para janeiro é onde a conta de mês costuma quebrar.
    expect(mesesEmAberto('2025-11-01', 39.9, [], '2026-01-15', null)).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
    ]);
  });

  it('sem valor mensal não tem mês em aberto', () => {
    // Quem não combinou pagar não deve nada. Chamar isso de dívida encheria a
    // fila de cobrança de gente que não tem o que pagar.
    expect(mesesEmAberto('2026-01-01', null, [], HOJE, null)).toEqual([]);
  });

  it('assinatura que começa no futuro não deve nada', () => {
    expect(mesesEmAberto('2026-12-01', 39.9, [], HOJE, null)).toEqual([]);
  });

  it('uma assinatura muito antiga devolve TODOS os meses, sem cortar', () => {
    // ⚠️ Este teste já afirmou o CONTRÁRIO, e era o defeito. A função cortava
    // nos doze mais recentes, e quem multiplicava pelo tamanho da lista — a
    // ficha e a fila de inadimplentes — calculava a dívida em cima do recorte.
    // Quem devia dezoito meses aparecia devendo doze, em silêncio, e o sócio
    // cobrava menos do que devia sem nunca saber.
    //
    // Resumir a lista continua valendo, mas é decisão de TELA e mora noutro
    // lugar. A conta precisa da verdade.
    const abertos = mesesEmAberto('2023-01-01', 39.9, [], HOJE, null);
    expect(abertos).toHaveLength(45);
    expect(abertos[0]).toBe('2023-01');
    expect(abertos[abertos.length - 1]).toBe('2026-09');
  });
});

describe('situacaoDaReceita', () => {
  it('sem cobrança é estado próprio, e não inadimplência', () => {
    expect(situacaoDaReceita('2026-01-01', null, [], HOJE, null)).toEqual({ tipo: 'sem_cobranca' });
  });

  it('em dia quando não falta mês', () => {
    const pagos = montarPagamentos([linha({ competencia: '2026-09-01' })]);
    expect(situacaoDaReceita('2026-09-01', 39.9, pagos, HOJE, null)).toEqual({ tipo: 'em_dia' });
  });

  it('devendo diz quantos meses e quanto', () => {
    // O total é o que decide se vale insistir ou encerrar.
    const situacao = situacaoDaReceita('2026-07-01', 39.9, [], HOJE, null);
    expect(situacao.tipo).toBe('devendo');
    if (situacao.tipo === 'devendo') {
      expect(situacao.meses).toBe(3);
      expect(situacao.total).toBeCloseTo(119.7);
    }
  });

  it('quem deve dezoito meses deve dezoito, e o total acompanha', () => {
    // ⚠️ O defeito que esta mudança conserta. O corte de doze meses vivia
    // dentro de `mesesEmAberto`, e esta função multiplica pelo TAMANHO da
    // lista que recebe — então o corte não encolhia só a lista, encolhia o
    // dinheiro. Quem devia 718,20 aparecia devendo 478,80, e a diferença
    // sumia sem nenhum aviso na tela.
    const situacao = situacaoDaReceita('2025-04-01', 39.9, [], HOJE, null);
    expect(situacao.tipo).toBe('devendo');
    if (situacao.tipo === 'devendo') {
      expect(situacao.meses).toBe(18);
      expect(situacao.total).toBeCloseTo(718.2);
    }
  });
});

describe('viradaParaOCartao', () => {
  it('quem não paga no cartão não tem virada', () => {
    // Nulo é "não se aplica", e é a resposta da esmagadora maioria. Devolver o
    // mês corrente aqui faria TODA assinatura manual parar de acumular hoje.
    expect(viradaParaOCartao(false, [], HOJE)).toBeNull();
  });

  it('⚠️ nem quando existe pagamento do gateway na lista', () => {
    // O sim ou não manda, e não a presença de uma fatura. Uma fatura antiga de
    // quem cancelou o cartão não pode parar a cobrança do acordo na mão.
    const doGateway = montarPagamentos([linha({ competencia: '2026-07-01', origem: 'stripe' })]);
    expect(viradaParaOCartao(false, doGateway, HOJE)).toBeNull();
  });

  it('paga no cartão e sem fatura registrada: a virada é o MÊS CORRENTE', () => {
    // O caso de hoje, e o que mais importa: o webhook só começou a gravar
    // agora e o histórico não foi importado, então quem já assina pelo cartão
    // não tem nenhuma fatura do lado de cá.
    //
    // O mês corrente é o ponto conservador: nada do passado é perdoado sem
    // prova, e a dívida para de crescer a partir de hoje.
    expect(viradaParaOCartao(true, [], HOJE)).toBe('2026-09');
  });

  it('com fatura, a virada é a competência MAIS ANTIGA', () => {
    // É o que faz a conta melhorar sozinha: quando as faturas chegam, a virada
    // recua para onde o cartão de fato assumiu, sem ninguém mexer.
    const doGateway = montarPagamentos([
      linha({ id: 'g1', competencia: '2026-08-01', origem: 'stripe' }),
      linha({ id: 'g2', competencia: '2026-06-01', origem: 'stripe' }),
      linha({ id: 'g3', competencia: '2026-09-01', origem: 'stripe' }),
    ]);
    expect(viradaParaOCartao(true, doGateway, HOJE)).toBe('2026-06');
  });

  it('⚠️ dinheiro da MÃO não vira virada', () => {
    // Sem este filtro, o primeiro Pix da pessoa pararia a cobrança do próprio
    // acordo que ele estava pagando — a conta se desligaria sozinha no mês em
    // que começou a funcionar.
    const naMao = montarPagamentos([linha({ competencia: '2026-06-01', origem: 'pix' })]);
    expect(viradaParaOCartao(true, naMao, HOJE)).toBe('2026-09');
  });

  it('fatura estornada não conta como virada', () => {
    // Dinheiro que voltou não prova que o cartão assumiu.
    const estornada = montarPagamentos([
      linha({ competencia: '2026-06-01', origem: 'stripe', estornado_em: '2026-06-10T12:00:00Z' }),
    ]);
    expect(viradaParaOCartao(true, estornada, HOJE)).toBe('2026-09');
  });
});

describe('mesesEmAberto com virada para o cartão', () => {
  it('⚠️ os meses ANTERIORES à virada continuam em aberto', () => {
    // A metade que não pode ser perdoada: o acordo na mão existiu, e o que não
    // foi pago naquele tempo continua devido. Zerar tudo apagaria dívida real
    // de quem simplesmente assinou pelo cartão depois.
    expect(mesesEmAberto('2026-06-01', 39.9, [], HOJE, '2026-08')).toEqual([
      '2026-06',
      '2026-07',
    ]);
  });

  it('⚠️ o mês da virada JÁ não acumula', () => {
    // A virada é inclusiva: o mês em que o cartão assumiu é do cartão. Contar
    // ele cobraria duas vezes o mesmo mês, uma em cada origem.
    expect(mesesEmAberto('2026-08-01', 39.9, [], HOJE, '2026-08')).toEqual([]);
  });

  it('e nenhum mês novo acumula depois dela', () => {
    expect(mesesEmAberto('2026-09-01', 39.9, [], HOJE, '2026-06')).toEqual([]);
  });

  it('sem virada, nada muda: a conta vai até hoje', () => {
    // O caminho de sempre, que é o de quase todo mundo. Um corte que vazasse
    // para quem não tem cartão esconderia dívida de verdade.
    expect(mesesEmAberto('2026-07-01', 39.9, [], HOJE, null)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
    ]);
  });

  it('a virada convive com o mês pago na mão', () => {
    // Os dois cortes são independentes: um tira o mês pago, o outro fecha a
    // série. Quem paga julho e vira em agosto não deve nada.
    const pagos = montarPagamentos([linha({ competencia: '2026-07-01', origem: 'pix' })]);
    expect(mesesEmAberto('2026-07-01', 39.9, pagos, HOJE, '2026-08')).toEqual([]);
  });

  it('situacaoDaReceita respeita a virada, e não só mesesEmAberto', () => {
    // ⚠️ São DOIS derivados da mesma regra, e o segundo multiplica pelo tamanho
    // da lista. Um passar a virada e o outro não faria o selo dizer "em dia"
    // com a linha de baixo listando meses, ou o contrário.
    expect(situacaoDaReceita('2026-08-01', 39.9, [], HOJE, '2026-08')).toEqual({ tipo: 'em_dia' });
  });
});

describe('resumirMeses', () => {
  // Rótulos sintéticos, e não meses: o que estes casos exercitam é a ordem e a
  // contagem, e `m1..m18` deixa a ponta cortada óbvia na mensagem de falha.
  // Chamar isto de `meses` prometia domínio e entregava etiqueta.
  const rotulos = (n: number) => Array.from({ length: n }, (_, i) => `m${i + 1}`);

  it('lista curta não é resumida, e nada fica oculto', () => {
    expect(resumirMeses(['2026-07', '2026-08'])).toEqual({
      mostrados: ['2026-07', '2026-08'],
      ocultos: 0,
    });
  });

  it('lista vazia não inventa resumo', () => {
    expect(resumirMeses([])).toEqual({ mostrados: [], ocultos: 0 });
  });

  it('exatamente no teto ainda não resume', () => {
    // A borda importa: resumir um item só trocaria um mês por "e mais 1", que
    // ocupa o mesmo espaço e diz menos.
    const { mostrados, ocultos } = resumirMeses(rotulos(MESES_MOSTRADOS_NA_TELA));
    expect(mostrados).toHaveLength(MESES_MOSTRADOS_NA_TELA);
    expect(ocultos).toBe(0);
  });

  it('acima do teto mostra os mais ANTIGOS e DIZ quantos ficaram', () => {
    // ⚠️ `ocultos` é o que impede a tela de mentir. Sem ele a linha mostraria
    // doze meses embaixo de um selo dizendo dezoito, e os dois números na
    // mesma tela se desmentiriam.
    //
    // ⚠️ E guarda a PONTA. A primeira versão manteve os mais recentes, só
    // porque era o que o código antigo fazia, e isso quebrava duas coisas: o
    // "e mais 6" ficava no fim da frase prometendo meses POSTERIORES ao
    // último mostrado, quando os escondidos eram os anteriores; e a ficha
    // sugeria lançar o mês mais antigo, que a linha não listava.
    //
    // Numa fila que existe para decidir insistir ou encerrar, a idade da
    // dívida é justamente o que não se corta.
    const { mostrados, ocultos } = resumirMeses(rotulos(18));
    expect(mostrados).toHaveLength(12);
    expect(ocultos).toBe(6);
    expect(mostrados[0]).toBe('m1');
    expect(mostrados[mostrados.length - 1]).toBe('m12');
  });

  it('nenhum mês some da conta: mostrados mais ocultos é sempre o total', () => {
    // A propriedade que garante que resumir nunca vira truncar.
    for (const n of [0, 1, 11, 12, 13, 45]) {
      const { mostrados, ocultos } = resumirMeses(rotulos(n));
      expect(mostrados.length + ocultos, `com ${n} meses`).toBe(n);
    }
  });
});

describe('lerValorDigitado', () => {
  it('vírgula é o decimal, que é como se digita aqui', () => {
    expect(lerValorDigitado('39,90')).toBe(39.9);
  });

  it('ponto também, que é o que sai de teclado numérico', () => {
    expect(lerValorDigitado('39.90')).toBe(39.9);
  });

  it('com vírgula presente, o ponto é separador de milhar', () => {
    // "1.500,00" é mil e quinhentos, e "1.500" sozinho é mil e quinhentos
    // também para quem digitou. A regra segue a vírgula: ela é quem decide.
    expect(lerValorDigitado('1.500,00')).toBe(1500);
  });

  it('em branco é nulo, que quer dizer sem cobrança', () => {
    // Nulo é uma escolha, e não ausência de resposta: existe assinatura dada
    // sem valor combinado, e ela não tem o que cobrar.
    expect(lerValorDigitado('')).toBeNull();
    expect(lerValorDigitado('   ')).toBeNull();
  });

  it('texto que não é número é inválido, e NÃO nulo', () => {
    // ⚠️ O erro que este retorno existe para impedir: devolver nulo aqui
    // gravaria "sem cobrança" para quem digitou o preço errado, e essa pessoa
    // nunca mais apareceria numa fila de cobrança.
    expect(lerValorDigitado('trinta e nove')).toBe('invalido');
    expect(lerValorDigitado('39,90,10')).toBe('invalido');
  });

  it('zero e negativo são inválidos', () => {
    // Zero não é sem cobrança: seria receita de R$ 0,00 somada num total, e
    // meses em aberto de valor nenhum numa fila de inadimplente.
    expect(lerValorDigitado('0')).toBe('invalido');
    expect(lerValorDigitado('-39,90')).toBe('invalido');
  });

  it('arredonda para duas casas, como o banco', () => {
    // `numeric(10, 2)` guardaria outro número, e a tela mostraria um valor e o
    // banco outro.
    expect(lerValorDigitado('39,999')).toBe(40);
  });

  it('aguenta o R$ colado, que é como se copia de um recado', () => {
    expect(lerValorDigitado('R$ 39,90')).toBe(39.9);
  });
});

describe('como os números aparecem', () => {
  it('o mês em português', () => {
    expect(formatarMes('2026-09')).toBe('09/2026');
  });

  it('o valor em reais, com centavos', () => {
    // Centavo faltando num número de dinheiro é o tipo de coisa que faz o
    // sócio desconfiar de todos os outros.
    expect(emReais(39.9).replace(/\u00a0/g, ' ')).toBe('R$ 39,90');
    expect(emReais(0).replace(/\u00a0/g, ' ')).toBe('R$ 0,00');
  });
});

describe('pagamento em outra moeda (#567)', () => {
  const linha = {
    id: 'p1',
    competencia: '2026-12-01',
    valor: '73.64',
    origem: 'stripe',
    pago_em: '2026-12-03',
    estornado_em: null,
    motivo_do_estorno: null,
  };

  it('linha sem moeda é real, como toda linha antes da migration 169', () => {
    const [p] = montarPagamentos([linha]);
    expect(p.moeda).toBe('BRL');
    expect(p.valorOriginal).toBeNull();
  });

  it('linha em peso guarda o original, e o valor continua sendo reais', () => {
    const [p] = montarPagamentos([{ ...linha, moeda: 'COP', valor_original: '42900' }]);
    expect(p.moeda).toBe('COP');
    expect(p.valorOriginal).toBe(42900);
    expect(p.valor).toBe(73.64);
  });

  it('a receita soma reais, e não o que o cliente pagou na moeda dele', () => {
    const pagamentos = montarPagamentos([
      { ...linha, moeda: 'COP', valor_original: '42900' },
      { ...linha, id: 'p2', valor: '39.90' },
    ]);
    expect(recebidoTotal(pagamentos)).toBeCloseTo(113.54, 2);
  });

  it('o original é escrito com o código da moeda, e não com "$"', () => {
    expect(naMoedaOriginal(42900, 'COP')).toBe('COP 42.900');
  });
});
