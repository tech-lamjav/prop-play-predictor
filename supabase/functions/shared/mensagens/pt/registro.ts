// O registro de uma aposta: o recibo do print/texto/áudio, o recibo da
// oportunidade registrada pelo botão, a pergunta do valor e as falhas.
//
// O DINHEIRO chega pronto (`dinheiro()` de formato-da-pessoa.ts, na moeda da
// pessoa). A cotação segue o setor: ponto em qualquer idioma, então chega como
// número e é escrita como veio.

export const registro = {
  /** O esporte gravado (o extrator padroniza em português), no idioma de quem lê. */
  esporte: (nome: string): string => nome,

  tipo: {
    single: "Simples",
    multiple: "Múltipla",
    system: "Sistema",
  } as Readonly<Record<string, string>>,

  /** O recibo do print/texto/áudio. Markdown do Telegram. */
  recibo: (p: {
    tipo: string;
    esporte: string;
    liga?: string | null;
    jogo: string;
    aposta: string;
    odd: number;
    valor: string;
    retorno: string;
    sequencia?: string | null;
  }): string =>
    [
      "🎯 *Aposta Registrada com Sucesso!*",
      "",
      "📊 *Detalhes da Aposta:*",
      `• *Tipo:* ${p.tipo}`,
      `• *Esporte:* ${p.esporte}${p.liga ? ` (${p.liga})` : ""}`,
      `• *Jogo:* ${p.jogo}`,
      `• *Aposta:* ${p.aposta}`,
      `• *Odds:* ${p.odd}`,
      `• *Valor:* ${p.valor}`,
      `• *Retorno Potencial:* ${p.retorno}`,
      ...(p.sequencia ? ["", p.sequencia] : []),
      "",
      "Quando o jogo terminar, eu te aviso o resultado. Já deu? Marca aqui 👇",
    ].join("\n"),

  /** Os botões do recibo. */
  botoes: {
    green: "✅ Green",
    red: "❌ Red",
    editar: "✏️ Editar",
    verBanca: "📊 Ver banca",
  },

  /** O recibo da oportunidade registrada pelo botão. HTML; textos já escapados. */
  reciboDaOportunidade: (p: {
    aposta: string;
    jogo: string;
    valor: string;
    odd: number;
    retorno: string;
    sequencia?: string | null;
    url: string;
  }): string =>
    [
      `✅ <b>Registrado no Betinho!</b>`,
      "",
      `<b>${p.aposta}</b>`,
      p.jogo,
      `${p.valor} · odd ${p.odd} · retorno ${p.retorno}`,
      ...(p.sequencia ? ["", p.sequencia] : []),
      "",
      `Tá pendente — quando o jogo acabar, eu fecho pra você. 📊 ${p.url}`,
    ].join("\n"),

  /** "Registrar X — quanto?" com os atalhos de unidade. HTML; aposta escapada. */
  quantoVaiColocar: (p: { aposta: string; odd: number }): string =>
    `📋 Registrar <b>${p.aposta}</b> (odd ${p.odd})\nQuanto você vai colocar?`,
  /** Sem unidade configurada: pergunta direto. */
  quantoColocou: (p: { aposta: string; odd: number }): string =>
    `📋 Registrar <b>${p.aposta}</b> (odd ${p.odd})\nQuanto você colocou? Responde com o valor aqui 👇`,
  /** Depois de "Outro valor". */
  qualValor: "Qual valor? Responde com o número aqui 👇",
  /** Placeholder do campo de resposta. `valor` é o exemplo sem símbolo. */
  exemploDeValor: (p: { valor: string }): string => `Ex: ${p.valor}`,

  botaoUmaUnidade: (p: { valor: string }): string => `1 unidade · ${p.valor}`,
  botaoMeiaUnidade: (p: { valor: string }): string => `½ unidade · ${p.valor}`,
  botaoOutroValor: "Outro valor",

  valorNaoEntendido: (p: { valor: string }): string =>
    `Não entendi o valor 🤔 Manda só o número, ex: ${p.valor}`,
  falhaAoRegistrar: "Deu ruim ao registrar — tenta de novo.",
  oportunidadeExpirada: "Essa oportunidade expirou 🕑",
  semUnidade: "Configure sua unidade no site ou toque em Outro valor.",
  registrado: "✅ Registrado!",
};
