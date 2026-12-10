// ============================================================================
// shared/contexto-da-pessoa.ts — em que idioma, em que relógio e em que moeda
// ============================================================================
// Spec na issue #620, ticket #621.
//
// É o ÚNICO lugar das funções de borda que decide como falar com uma pessoa.
// Toda mensagem do Betinho recebe um `ContextoDaPessoa` pronto; nenhuma função
// lê idioma, fuso ou moeda por conta própria. Sem isso cada envio reinventaria
// a ordem dos sinais, e a primeira divergência faria a mesma pessoa receber o
// recibo em espanhol e o resumo em português.
//
// ── A ORDEM DOS SINAIS ──────────────────────────────────────────────────────
// Idioma:
//   1. o que a pessoa escolheu (no site ou no `/idioma`);
//   2. o país do cadastro, quando é de língua espanhola ou portuguesa;
//   3. o idioma do aparelho que o Telegram informa — SÓ para quem ainda não
//      tem conta vinculada. Com conta, o país do cadastro é sinal melhor que o
//      aparelho, e a pessoa tem dois caminhos para escolher se quiser;
//   4. português.
// Fuso: o do navegador (gravado pelo site) → o principal do país → Brasília.
// Moeda: a do país do cadastro, a mesma que o site usa para a banca.
//
// Sem sinal nenhum, o contexto é português, Brasília e real: exatamente o que
// a base inteira recebia antes desta função existir. É o que permite cada
// etapa da #620 ir para produção sem mudar nada para quem já usa.
// ============================================================================

import {
  FUSO_PADRAO,
  FUSO_PRINCIPAL_DO_PAIS,
  IDIOMA_DO_PAIS,
  MOEDA_PADRAO,
  moedaDoPais,
  normalizarPais,
} from "./paises.ts";

/** Os idiomas que o Betinho fala. Espelha `IDIOMAS` do site. */
export const IDIOMAS = ["pt", "es"] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const IDIOMA_PADRAO: Idioma = "pt";

/**
 * O nome de cada idioma NA PRÓPRIA LÍNGUA, como no site (`NOME_DO_IDIOMA`):
 * quem não lê a língua da mensagem precisa reconhecer a dele no botão.
 */
export const NOME_DO_IDIOMA: Readonly<Record<Idioma, string>> = {
  pt: "Português",
  es: "Español",
};

export interface ContextoDaPessoa {
  idioma: Idioma;
  /** Fuso IANA, sempre válido: `America/Bogota`. */
  fuso: string;
  /** Código ISO 4217 da moeda de leitura: `COP`. */
  moeda: string;
}

export const CONTEXTO_PADRAO: Readonly<ContextoDaPessoa> = Object.freeze({
  idioma: IDIOMA_PADRAO,
  fuso: FUSO_PADRAO,
  moeda: MOEDA_PADRAO,
});

/** O que a conta guarda sobre a pessoa. Qualquer campo pode faltar. */
export interface SinaisDaConta {
  idioma?: string | null;
  fuso?: string | null;
  /** O país declarado no cadastro (ISO alfa-2). */
  pais?: string | null;
}

export function ehIdioma(valor: unknown): valor is Idioma {
  return typeof valor === "string" &&
    (IDIOMAS as readonly string[]).includes(valor);
}

/**
 * O idioma de uma marca de idioma com região: `es-419` vira `es`, `pt-br`
 * vira `pt`. Marca que o produto não fala volta nula, e nulo é AUSÊNCIA de
 * sinal, nunca escolha.
 */
export function idiomaDaMarca(marca: string | null | undefined): Idioma | null {
  const base = (marca ?? "").trim().toLowerCase().split(/[-_]/)[0];
  return ehIdioma(base) ? base : null;
}

/**
 * Se o texto é um fuso IANA que o motor de datas conhece.
 *
 * Pergunta ao próprio `Intl`, e não a uma lista: a lista de fusos muda (o
 * México mudou em 2022), e quem formata a hora é o `Intl` — se ele aceita, a
 * mensagem sai certa; se não aceita, usar o fuso derrubaria o envio inteiro.
 */
export function ehFuso(valor: unknown): valor is string {
  if (typeof valor !== "string" || valor.trim() === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: valor });
    return true;
  } catch {
    return false;
  }
}

/**
 * Decide o contexto a partir dos sinais. PURA: quem lê banco é
 * `carregarContextos`, e é isso que deixa a regra testável sem rede.
 *
 * @param conta  Os sinais da conta, ou nulo quando o chat não tem conta
 *   vinculada (quem abriu o bot sem passar pelo site).
 * @param idiomaDoTelegram  O `language_code` do aparelho. Só vale sem conta.
 */
export function resolverContexto(
  conta: SinaisDaConta | null,
  idiomaDoTelegram?: string | null,
): ContextoDaPessoa {
  if (!conta) {
    return {
      ...CONTEXTO_PADRAO,
      idioma: idiomaDaMarca(idiomaDoTelegram) ?? IDIOMA_PADRAO,
    };
  }

  const pais = normalizarPais(conta.pais);
  const escolhido = conta.idioma?.trim().toLowerCase();

  const idioma: Idioma = ehIdioma(escolhido)
    ? escolhido
    : (pais && IDIOMA_DO_PAIS[pais]) || IDIOMA_PADRAO;

  const fuso = ehFuso(conta.fuso)
    ? conta.fuso
    : (pais && FUSO_PRINCIPAL_DO_PAIS[pais]) || FUSO_PADRAO;

  return { idioma, fuso, moeda: moedaDoPais(pais) };
}

// ── leitura no banco ────────────────────────────────────────────────────────

/**
 * O cliente do supabase-js, no mínimo que este módulo usa. Tipado por forma
 * pelo mesmo motivo de `shared/telegram.ts`: as funções de borda usam versões
 * diferentes do pacote.
 */
type Banco = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

interface LinhaDeSinais {
  user_id: string;
  idioma: string | null;
  fuso: string | null;
  pais: string | null;
}

/**
 * O contexto de várias pessoas numa ida ao banco.
 *
 * Uma consulta por rodada, e não uma por pessoa: o resumo diário manda para
 * centenas. Quem não volta da consulta recebe o padrão.
 *
 * ⚠️ FALHAR AQUI NÃO DERRUBA O ENVIO. Se o banco não responder, todo mundo
 * recebe o padrão — que é o que todo mundo recebia antes. Mensagem em
 * português para um colombiano é ruim; nenhuma mensagem para ninguém é pior.
 */
export async function carregarContextos(
  supabase: Banco,
  ids: readonly string[],
): Promise<Map<string, ContextoDaPessoa>> {
  const contextos = new Map<string, ContextoDaPessoa>();
  const unicos = [...new Set(ids.filter(Boolean))];
  for (const id of unicos) contextos.set(id, { ...CONTEXTO_PADRAO });
  if (unicos.length === 0) return contextos;

  const { data, error } = await supabase.rpc("sinais_do_contexto", {
    p_ids: unicos,
  });
  if (error) {
    console.error("contexto_da_pessoa_falhou", { erro: error.message });
    return contextos;
  }

  for (const linha of (data ?? []) as LinhaDeSinais[]) {
    contextos.set(linha.user_id, resolverContexto(linha));
  }
  return contextos;
}

/** O contexto de uma pessoa só. Mesma regra e mesmo recuo do lote. */
export async function carregarContexto(
  supabase: Banco,
  userId: string,
): Promise<ContextoDaPessoa> {
  const contextos = await carregarContextos(supabase, [userId]);
  return contextos.get(userId) ?? { ...CONTEXTO_PADRAO };
}
