// ============================================================================
// shared/paises.ts — o que o país do cadastro diz sobre a pessoa, no servidor
// ============================================================================
// O site já sabe, por país, a moeda (`src/config/moedas.ts`) e o fuso
// (`src/config/pais-do-fuso.ts`). As funções de borda rodam em Deno e não
// importam o `src`, então a regra existe duas vezes — e a guarda de paridade
// (`src/config/paises-paridade.test.ts`) é o que impede as duas de divergirem.
// Sem ela, o site mostraria a banca em sol e o Betinho escreveria o recibo em
// real, e ninguém veria, porque tela e DM são lidas em momentos diferentes.
//
// O código é ISO 3166-1 alfa-2, o mesmo que o cadastro grava no metadado da
// conta (`country`) e que a resolução de país por IP usa.
// ============================================================================

/**
 * A moeda em que o dinheiro DA PRÓPRIA PESSOA é escrito, por país.
 *
 * Cópia de `MOEDA_DO_PAIS` do site. É a moeda de leitura (banca, aposta,
 * unidade), e não a de cobrança: quem decide em que moeda o produto COBRA é o
 * `preco-do-checkout`, que hoje só conhece real e peso colombiano. As duas
 * perguntas têm respostas diferentes para um peruano — ele lê a banca em sol e
 * paga em real — e por isso não são a mesma tabela.
 *
 * ⚠️ NÃO É CONVERSÃO. Trocar a moeda troca o símbolo e a pontuação, nunca o
 * número.
 */
export const MOEDA_DO_PAIS: Readonly<Record<string, string>> = {
  BR: "BRL",
  PE: "PEN",
  AR: "ARS",
  MX: "MXN",
  CL: "CLP",
  CO: "COP",
  UY: "UYU",
  PY: "PYG",
  BO: "BOB",
  EC: "USD",
  VE: "VES",
  CR: "CRC",
  PA: "PAB",
  GT: "GTQ",
  DO: "DOP",
  PT: "EUR",
  ES: "EUR",
  US: "USD",
  IT: "EUR",
  GB: "GBP",
  FR: "EUR",
  DE: "EUR",
  CA: "CAD",
  AO: "AOA",
  MZ: "MZN",
  JP: "JPY",
  AU: "AUD",
};

export const MOEDA_PADRAO = "BRL";

/**
 * O idioma em que cada moeda se escreve. Cópia de `LOCALE_DA_MOEDA` do site:
 * "R$ 50,00" e "$ 20.000" saem daqui, e não do idioma da mensagem — um
 * colombiano lendo em espanhol escreve peso com ponto de milhar, e o mesmo
 * espanhol para um peruano escreve sol com vírgula.
 */
export const LOCALE_DA_MOEDA: Readonly<Record<string, string>> = {
  BRL: "pt-BR",
  PEN: "es-PE",
  ARS: "es-AR",
  MXN: "es-MX",
  CLP: "es-CL",
  COP: "es-CO",
  UYU: "es-UY",
  PYG: "es-PY",
  BOB: "es-BO",
  VES: "es-VE",
  CRC: "es-CR",
  PAB: "es-PA",
  GTQ: "es-GT",
  DOP: "es-DO",
  USD: "en-US",
  EUR: "es-ES",
  GBP: "en-GB",
  CAD: "en-CA",
  AOA: "pt-AO",
  MZN: "pt-MZ",
  JPY: "ja-JP",
  AUD: "en-AU",
};

/**
 * O fuso de quem é do país e não deu nenhum sinal melhor.
 *
 * É RECUO, e não verdade: o fuso de verdade vem do navegador, gravado na conta
 * pelo site. Para país de fuso único (Colômbia, Peru, Chile continental) o
 * recuo acerta sempre; para país de vários (Brasil, México, Estados Unidos) ele
 * acerta a capital e erra o resto, e é por isso que o navegador ganha dele.
 *
 * A guarda de paridade confere que o site, olhando este fuso, devolve o mesmo
 * país — o que impede um fuso digitado errado de mandar o colombiano para o
 * relógio de outro lugar.
 */
export const FUSO_PRINCIPAL_DO_PAIS: Readonly<Record<string, string>> = {
  BR: "America/Sao_Paulo",
  PE: "America/Lima",
  AR: "America/Argentina/Buenos_Aires",
  MX: "America/Mexico_City",
  CL: "America/Santiago",
  CO: "America/Bogota",
  UY: "America/Montevideo",
  PY: "America/Asuncion",
  BO: "America/La_Paz",
  EC: "America/Guayaquil",
  VE: "America/Caracas",
  CR: "America/Costa_Rica",
  PA: "America/Panama",
  GT: "America/Guatemala",
  DO: "America/Santo_Domingo",
  PT: "Europe/Lisbon",
  ES: "Europe/Madrid",
  US: "America/New_York",
  IT: "Europe/Rome",
  GB: "Europe/London",
  FR: "Europe/Paris",
  DE: "Europe/Berlin",
  CA: "America/Toronto",
  AO: "Africa/Luanda",
  MZ: "Africa/Maputo",
  JP: "Asia/Tokyo",
  AU: "Australia/Sydney",
};

export const FUSO_PADRAO = "America/Sao_Paulo";

/**
 * O idioma que o país sugere, para quem nunca escolheu.
 *
 * ⚠️ SÓ PAÍS DE LÍNGUA ESPANHOLA OU PORTUGUESA ENTRA. A #620 escreveu "país
 * diferente de Brasil vira espanhol", e a regra foi afinada aqui de propósito:
 * Portugal, Angola e Moçambique falam português, e mandar espanhol para eles
 * seria pior que o padrão. Estados Unidos, Itália, Japão e os outros ficam de
 * fora porque o produto não fala a língua deles — e, sem sinal, a pessoa cai
 * no padrão da casa, que é o que já recebia antes.
 */
export const IDIOMA_DO_PAIS: Readonly<Record<string, "pt" | "es">> = {
  BR: "pt",
  PT: "pt",
  AO: "pt",
  MZ: "pt",
  PE: "es",
  AR: "es",
  MX: "es",
  CL: "es",
  CO: "es",
  UY: "es",
  PY: "es",
  BO: "es",
  EC: "es",
  VE: "es",
  CR: "es",
  PA: "es",
  GT: "es",
  DO: "es",
  ES: "es",
};

/** O código normalizado, ou nulo quando não há código que se aproveite. */
export function normalizarPais(pais: string | null | undefined): string | null {
  const codigo = (pais ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(codigo) ? codigo : null;
}

export function moedaDoPais(pais: string | null | undefined): string {
  const codigo = normalizarPais(pais);
  return (codigo && MOEDA_DO_PAIS[codigo]) || MOEDA_PADRAO;
}

export function localeDaMoeda(moeda: string): string {
  return LOCALE_DA_MOEDA[moeda] ?? "pt-BR";
}
