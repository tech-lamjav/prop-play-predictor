import { assertEquals } from "./_assert.ts";
import { pagamentoDaFatura } from "../shared/pagamento-da-fatura.ts";

/**
 * O que este arquivo protege: um registro de DINHEIRO.
 *
 * Os dois erros possíveis não custam a mesma coisa. Perder um pagamento
 * aparece como total baixo, e alguém confere. INVENTAR um pagamento vira
 * receita que nunca existiu, e ninguém procura o que não sabe que está errado.
 * Por isso a função recusa em vez de adivinhar, e estes testes cobram cada
 * recusa uma a uma.
 *
 * A mesma regra roda em dois lugares — o webhook, para a fatura de amanhã, e o
 * script que importa o histórico. Se divergirem, o total de uma pessoa passa a
 * depender de por onde o dinheiro entrou.
 */

const PESSOA = "u1";

// 15/10/2026 12:00 UTC — longe da virada do dia, para o teste não depender de
// hora cheia. Em Brasília, 09:00 do mesmo dia.
const PAGO_EM = Date.UTC(2026, 9, 15, 12, 0, 0) / 1000;
const INICIO_DO_PERIODO = Date.UTC(2026, 9, 15, 12, 0, 0) / 1000;

const fatura = (over: Record<string, unknown> = {}) => ({
  id: "in_123",
  amount_paid: 3990,
  currency: "brl",
  created: PAGO_EM,
  status_transitions: { paid_at: PAGO_EM },
  lines: { data: [{ period: { start: INICIO_DO_PERIODO } }] },
  ...over,
});

function gravado(f: unknown, pessoa: string | null = PESSOA) {
  const r = pagamentoDaFatura(f, pessoa);
  if (r.tipo !== "gravar") throw new Error(`esperava gravar, veio recusa: ${r.motivo}`);
  return r.pagamento;
}

function recusa(f: unknown, pessoa: string | null = PESSOA) {
  const r = pagamentoDaFatura(f, pessoa);
  if (r.tipo !== "recusa") throw new Error("esperava recusa, veio gravar");
  return r.motivo;
}

Deno.test("uma fatura paga vira um pagamento de origem stripe", () => {
  const p = gravado(fatura());
  assertEquals(p.user_id, "u1");
  assertEquals(p.origem, "stripe");
  assertEquals(p.stripe_invoice_id, "in_123");
});

Deno.test("centavos viram reais", () => {
  // `amount_paid` é o que de fato entrou, já com desconto — e não o preço de
  // tabela do plano. Somar centavos como se fossem reais multiplicaria a
  // receita por cem.
  assertEquals(gravado(fatura({ amount_paid: 3990 })).valor, 39.9);
  assertEquals(gravado(fatura({ amount_paid: 10 })).valor, 0.1);
});

Deno.test("a competência sai do período DECLARADO pela fatura", () => {
  // Nunca de assumir que todo plano é mensal: o código nunca leu o intervalo do
  // preço, e um preço anual cadastrado passaria despercebido.
  const emAgosto = Date.UTC(2026, 7, 3, 12, 0, 0) / 1000;
  const p = gravado(fatura({ lines: { data: [{ period: { start: emAgosto } }] } }));
  assertEquals(p.competencia, "2026-08-01");
});

Deno.test("a competência é sempre o dia 1º, que é o que a tabela exige", () => {
  assertEquals(gravado(fatura()).competencia, "2026-10-01");
});

Deno.test("sem período declarado, cai para o mês em que o dinheiro caiu", () => {
  // É palpite, e o único aceitável aqui: recusar perderia dinheiro de verdade
  // do total, e o mês do pagamento acerta no caso comum.
  const p = gravado(fatura({ lines: undefined, period_start: undefined }));
  assertEquals(p.competencia, "2026-10-01");
});

Deno.test("as datas são o dia de BRASÍLIA, e não o de UTC", () => {
  // ⚠️ 01:00Z do dia 1º ainda é 31 do mês anterior aqui. Em UTC o pagamento
  // pularia de mês, e o mês é o número que decide se a pessoa está devendo.
  const madrugada = Date.UTC(2026, 9, 1, 1, 0, 0) / 1000;
  const p = gravado(
    fatura({
      status_transitions: { paid_at: madrugada },
      lines: { data: [{ period: { start: madrugada } }] },
    }),
  );
  assertEquals(p.pago_em, "2026-09-30");
  assertEquals(p.competencia, "2026-09-01");
});

Deno.test("o dia do pagamento pode ser de outro mês que o da competência", () => {
  // Uma fatura de setembro paga em outubro. Guardar só uma das datas perderia
  // a distinção que responde qual mês está em aberto.
  const setembro = Date.UTC(2026, 8, 28, 12, 0, 0) / 1000;
  const outubro = Date.UTC(2026, 9, 2, 12, 0, 0) / 1000;
  const p = gravado(
    fatura({
      status_transitions: { paid_at: outubro },
      lines: { data: [{ period: { start: setembro } }] },
    }),
  );
  assertEquals(p.competencia, "2026-09-01");
  assertEquals(p.pago_em, "2026-10-02");
});

Deno.test("⚠️ fatura que cobre MAIS DE UM MÊS é recusada, e não empilhada", () => {
  // Hoje todo preço cadastrado é mensal, mas o código nunca leu o intervalo do
  // preço: se alguém criar um preço anual e apontar uma variável para ele, uma
  // fatura passaria a cobrir doze meses.
  //
  // Gravar isso numa competência só poria doze meses de dinheiro num mês, e os
  // outros onze apareceriam EM ABERTO — a pessoa seria cobrada por um período
  // que ela já pagou.
  //
  // Dividir seria pior: cada pedaço precisaria de identificador próprio, e é o
  // identificador da fatura que garante "uma fatura, uma vez". Inventar
  // identificadores derrubaria a única proteção contra a reentrega de evento.
  const anual = {
    lines: {
      data: [
        {
          period: {
            start: Date.UTC(2026, 0, 15, 12, 0, 0) / 1000,
            end: Date.UTC(2027, 0, 15, 12, 0, 0) / 1000,
          },
        },
      ],
    },
  };
  assertEquals(recusa(fatura(anual)), "periodo cobre 12 meses de competencia");
});

Deno.test("⚠️ a renovação mensal por ANIVERSÁRIO passa, e não é confundida com longa", () => {
  // O defeito que a revisão pegou, e ele teria zerado a receita do gateway.
  //
  // O Stripe declara o período com fim EXCLUSIVO: 28/09 a 28/10 é UM mês. A
  // primeira versão somava um, dava dois, e o guarda recusava — ou seja,
  // recusava toda renovação mensal real. Nenhum pagamento seria gravado, e o
  // webhook só escreve aviso no log: o dinheiro sumiria calado.
  //
  // ⚠️ E um teste meu CONSAGRAVA o defeito: ele usava 15/09 a 15/10, que é a
  // forma exata de uma mensalidade comum, e afirmava que a recusa estava certa.
  const porAniversario = {
    lines: {
      data: [
        {
          period: {
            start: Date.UTC(2026, 8, 28, 12, 0, 0) / 1000,
            end: Date.UTC(2026, 9, 28, 12, 0, 0) / 1000,
          },
        },
      ],
    },
  };
  assertEquals(gravado(fatura(porAniversario)).competencia, "2026-09-01");
});

Deno.test("dois meses de verdade continuam sendo recusados", () => {
  // Dois meses inteiros: 15/09 a 15/11. Sem este caso, tirar o guarda inteiro
  // passaria despercebido.
  const doisMeses = {
    lines: {
      data: [
        {
          period: {
            start: Date.UTC(2026, 8, 15, 12, 0, 0) / 1000,
            end: Date.UTC(2026, 10, 15, 12, 0, 0) / 1000,
          },
        },
      ],
    },
  };
  assertEquals(recusa(fatura(doisMeses)), "periodo cobre 2 meses de competencia");
});

Deno.test("o mês inteiro dentro do mesmo mês continua passando", () => {
  // O outro lado do guarda: recusar demais faria o dinheiro de verdade sumir
  // do total. Uma fatura de 1 a 30 de setembro é um mês só.
  const mesCheio = {
    lines: {
      data: [
        {
          period: {
            start: Date.UTC(2026, 8, 1, 12, 0, 0) / 1000,
            end: Date.UTC(2026, 8, 30, 12, 0, 0) / 1000,
          },
        },
      ],
    },
  };
  assertEquals(gravado(fatura(mesCheio)).competencia, "2026-09-01");
});

Deno.test("sem fim de período declarado, não recusa por suspeita", () => {
  // Faltar o fim não é sinal de período longo. Recusar aqui perderia dinheiro
  // de verdade por falta de dado, e o caminho do mês do pagamento já cobre.
  //
  // ⚠️ O início aqui é de AGOSTO, e não o padrão da fábrica. A primeira versão
  // passava um `lines` idêntico ao padrão, então não exercitava nada: o teste
  // teria passado com a função ignorando o argumento inteiro.
  const inicioEmAgosto = Date.UTC(2026, 7, 10, 12, 0, 0) / 1000;
  const semFim = { lines: { data: [{ period: { start: inicioEmAgosto } }] } };
  assertEquals(gravado(fatura(semFim)).competencia, "2026-08-01");
});

Deno.test("sem pessoa resolvida, recusa em vez de gravar órfão", () => {
  // Pagamento sem dono é dinheiro sem pessoa, e o script de importação relata
  // isso em vez de adivinhar.
  assertEquals(recusa(fatura(), null), "sem pessoa resolvida");
  assertEquals(recusa(fatura(), ""), "sem pessoa resolvida");
});

Deno.test("sem identificador de fatura, recusa", () => {
  // O identificador é o que garante que a mesma fatura entre uma vez só. Sem
  // ele não há idempotência, e a reentrega de evento duplicaria o dinheiro.
  assertEquals(recusa(fatura({ id: undefined })), "fatura sem identificador");
  assertEquals(recusa(fatura({ id: "   " })), "fatura sem identificador");
});

Deno.test("fatura de valor zero não é dinheiro que entrou", () => {
  // Existe — cupom de cem por cento, ajuste. Gravar como pagamento inflaria o
  // total com nada.
  assertEquals(recusa(fatura({ amount_paid: 0 })), "fatura sem valor pago");
  assertEquals(recusa(fatura({ amount_paid: undefined })), "fatura sem valor pago");
});

Deno.test("moeda diferente de real é recusada, e não convertida", () => {
  // ⚠️ Converter exigiria cotação, e cotação errada num registro de dinheiro é
  // um erro que ninguém percebe depois.
  assertEquals(recusa(fatura({ currency: "usd" })), "moeda nao suportada: usd");
});

Deno.test("fatura sem data nenhuma é recusada", () => {
  assertEquals(
    recusa(fatura({ status_transitions: undefined, created: undefined })),
    "fatura sem data",
  );
});

Deno.test("lixo no lugar da fatura não derruba, recusa", () => {
  // O handler recebe o que o gateway mandar, e o formato já mudou entre
  // versões. Estourar aqui derrubaria o processamento do evento inteiro.
  assertEquals(recusa(null), "fatura sem identificador");
  assertEquals(recusa({}), "fatura sem identificador");
  assertEquals(recusa(fatura({ amount_paid: "trinta e nove" })), "fatura sem valor pago");
});

// ============================================================================
// Peso colombiano (#567)
// ============================================================================
// Uma venda na Colômbia é cobrada em COP com o IVA de 19% DENTRO do preço. O
// registro guarda as duas faces do mesmo dinheiro: o que o cliente pagou, na
// moeda dele, e o que caiu na nossa conta, em reais. A receita do CRM soma só
// reais — é por isso que `valor` continua sendo reais.
//
// O valor em reais NÃO é calculado aqui. Ele vem de fora, do que o Stripe de
// fato creditou, e o módulo continua sem rede. Sem esse número, recusa: uma
// cotação estimada num registro de dinheiro é o erro que ninguém percebe.
// ============================================================================

const faturaEmPeso = (over: Record<string, unknown> = {}) =>
  fatura({
    currency: "cop",
    // COP 42.900, em centavos como o Stripe manda.
    amount_paid: 4290000,
    // IVA inclusivo de 19%: 42.900 − 42.900/1,19 = 6.849,58.
    total_taxes: [{ amount: 684958 }],
    customer_address: { country: "CO" },
    ...over,
  });

const CREDITADO = { valorEmReais: 73.64 };

Deno.test("COP: o valor é o que caiu em reais, e não o que o cliente pagou", () => {
  const r = pagamentoDaFatura(faturaEmPeso(), PESSOA, CREDITADO);
  if (r.tipo !== "gravar") throw new Error(`esperava gravar: ${r.motivo}`);
  assertEquals(r.pagamento.valor, 73.64);
  assertEquals(r.pagamento.moeda, "COP");
});

Deno.test("COP: o que o cliente pagou e o IVA ficam guardados na moeda dele", () => {
  const r = pagamentoDaFatura(faturaEmPeso(), PESSOA, CREDITADO);
  if (r.tipo !== "gravar") throw new Error(`esperava gravar: ${r.motivo}`);
  assertEquals(r.pagamento.valor_original, 42900);
  assertEquals(r.pagamento.iva_original, 6849.58);
});

Deno.test("COP: o país do endereço de cobrança fica guardado", () => {
  // É a origem declarada: evidência de terceiro de que o serviço foi usado fora.
  const r = pagamentoDaFatura(faturaEmPeso(), PESSOA, CREDITADO);
  if (r.tipo !== "gravar") throw new Error(`esperava gravar: ${r.motivo}`);
  assertEquals(r.pagamento.pais_cobranca, "CO");
});

Deno.test("COP: o IVA também é lido do formato antigo da fatura", () => {
  // O formato da fatura já mudou entre versões do Stripe; `tax` é o antigo.
  const r = pagamentoDaFatura(
    faturaEmPeso({ total_taxes: undefined, tax: 684958 }),
    PESSOA,
    CREDITADO,
  );
  if (r.tipo !== "gravar") throw new Error(`esperava gravar: ${r.motivo}`);
  assertEquals(r.pagamento.iva_original, 6849.58);
});

Deno.test("⚠️ COP sem o valor creditado em reais é recusado, e não estimado", () => {
  const r = pagamentoDaFatura(faturaEmPeso(), PESSOA);
  assertEquals(r.tipo, "recusa");
  if (r.tipo === "recusa") assertEquals(r.motivo, "sem valor creditado em reais");
  const zero = pagamentoDaFatura(faturaEmPeso(), PESSOA, { valorEmReais: 0 });
  assertEquals(zero.tipo, "recusa");
});

Deno.test("⚠️ COP sem IVA declarado é recusado: venda colombiana sempre tem IVA", () => {
  // Fatura em peso sem imposto quer dizer preço configurado sem a alíquota. Gravar
  // calado esconderia que vendemos sem recolher.
  const r = pagamentoDaFatura(faturaEmPeso({ total_taxes: undefined }), PESSOA, CREDITADO);
  assertEquals(r.tipo, "recusa");
  if (r.tipo === "recusa") assertEquals(r.motivo, "fatura em COP sem IVA declarado");
});

Deno.test("COP continua obedecendo as outras recusas", () => {
  const longa = pagamentoDaFatura(
    faturaEmPeso({
      lines: {
        data: [{
          period: {
            start: Date.UTC(2026, 0, 15) / 1000,
            end: Date.UTC(2027, 0, 15) / 1000,
          },
        }],
      },
    }),
    PESSOA,
    CREDITADO,
  );
  assertEquals(longa.tipo, "recusa");
  assertEquals(pagamentoDaFatura(faturaEmPeso(), null, CREDITADO).tipo, "recusa");
});

Deno.test("BRL: continua igual, agora dizendo a moeda", () => {
  const p = gravado(fatura());
  assertEquals(p.valor, 39.9);
  assertEquals(p.moeda, "BRL");
  assertEquals(p.valor_original, null);
  assertEquals(p.iva_original, null);
});

Deno.test("BRL: o valor creditado, se vier, não muda nada", () => {
  // Em real, o que o cliente pagou já é o número da receita.
  const r = pagamentoDaFatura(fatura(), PESSOA, { valorEmReais: 1 });
  if (r.tipo !== "gravar") throw new Error(`esperava gravar: ${r.motivo}`);
  assertEquals(r.pagamento.valor, 39.9);
});

Deno.test("outras moedas continuam recusadas", () => {
  assertEquals(
    pagamentoDaFatura(fatura({ currency: "usd" }), PESSOA, CREDITADO).tipo,
    "recusa",
  );
});
