/**
 * O que o gateway disse, e o que isso libera.
 *
 * ============================================================================
 * Duas perguntas que estavam coladas numa linha só
 * ============================================================================
 * O webhook decidia acesso com um ternário solto:
 *
 *   const ativa = status === 'active' || status === 'trialing';
 *   const status = ativa ? 'premium' : 'free';
 *
 * E gravava só o resultado. Com isso, `past_due` — cartão recusado, pessoa
 * ainda cliente, conversa que dá para salvar — virava exatamente a mesma coisa
 * que uma assinatura cancelada há um ano. A informação era DESTRUÍDA na
 * gravação, e nenhuma tela conseguia distinguir os dois depois.
 *
 * Aqui as duas perguntas ficam separadas:
 *
 *   1. quem entra no produto  → `acessoDaSituacao`, que continua devolvendo só
 *      `premium` ou `free`, porque é isso que as colunas de portão entendem;
 *   2. o que o gateway relatou → `situacaoCrua`, guardada como veio.
 *
 * ⚠️ A regra de acesso NÃO muda neste módulo. Ela é copiada como estava, de
 * propósito: mexer em quem entra é outro assunto, e faria um conserto de
 * visibilidade virar incidente de acesso.
 */

/**
 * As situações que liberam o produto.
 *
 * `trialing` está aqui porque é assinatura ativa em período de teste DO STRIPE.
 * Desde o #573 é o caminho normal de quem assina pela primeira vez: 3 dias com
 * cartão, e tratar como sem acesso bloquearia na hora quem acabou de começar.
 */
export const SITUACOES_COM_ACESSO = ["active", "trialing"] as const;

/** `premium` ou `free`: o que as colunas de portão entendem, e só isso. */
export function acessoDaSituacao(cru: string | null | undefined): "premium" | "free" {
  const s = situacaoCrua(cru);
  /*
   * ⚠️ Situação desconhecida NÃO dá acesso.
   *
   * O Stripe pode criar um estado novo amanhã, e o padrão aqui decide o que
   * acontece nesse dia. Conceder acesso a mais do que foi pago é pior que
   * conceder de menos, porque ninguém reclama — é o mesmo raciocínio que
   * `camposDoPlano` já usa para plano desconhecido.
   */
  return s !== null && (SITUACOES_COM_ACESSO as readonly string[]).includes(s)
    ? "premium"
    : "free";
}

/**
 * A situação como o gateway relatou, normalizada só no espaço e na caixa.
 *
 * ⚠️ NÃO valida contra uma lista. O Stripe é dono do vocabulário dele, e uma
 * lista nossa recusaria um estado novo justamente na hora de gravar — que é o
 * pior momento para descobrir que o vocabulário mudou. Guardar o que veio deixa
 * a tela mostrar "não conheço este estado" em vez de mentir.
 */
export function situacaoCrua(cru: string | null | undefined): string | null {
  const s = (cru ?? "").trim().toLowerCase();
  return s === "" ? null : s;
}

/**
 * Quando termina o teste com cartão desta assinatura, em ISO, ou nulo (#575).
 *
 * É a data da PRIMEIRA COBRANÇA, e por isso é nula em dois casos:
 *
 *   · a assinatura não está em teste, mesmo com `trial_end` preenchido — o
 *     Stripe mantém `trial_end` depois que o teste acaba, e gravar uma data
 *     passada faria a tela anunciar uma cobrança que já aconteceu;
 *   · a pessoa cancelou no meio do teste. O acesso segue até o fim dos 3 dias
 *     (a situação continua `trialing`), mas não vem cobrança nenhuma, e o aviso
 *     de 24h antes não pode ir para ela.
 */
export function fimDoTesteDaAssinatura(assinatura: unknown): string | null {
  const a = assinatura as {
    status?: string | null;
    trial_end?: number | null;
    cancel_at_period_end?: boolean | null;
    cancel_at?: number | null;
  };
  if (situacaoCrua(a?.status) !== "trialing") return null;
  if (a.cancel_at_period_end === true || (typeof a.cancel_at === "number" && a.cancel_at > 0)) {
    return null;
  }
  const segundos = a?.trial_end;
  if (typeof segundos !== "number" || !Number.isFinite(segundos) || segundos <= 0) return null;
  return new Date(segundos * 1000).toISOString();
}

/**
 * O fim do período atual da assinatura, em ISO, ou nulo.
 *
 * ⚠️ Lê os DOIS formatos do Stripe. Na API 2025-03-31 (basil), que é a do
 * endpoint de produção, `current_period_end` saiu do topo da assinatura e foi
 * para cada item. O webhook lia só o topo, e a data saía nula para todo mundo:
 * a tela de assinatura deixava de mostrar a próxima cobrança. No teste com
 * cartão, o fim do período é o fim do teste.
 */
export function fimDoPeriodoDaAssinatura(assinatura: unknown): string | null {
  const a = assinatura as {
    current_period_end?: number | null;
    items?: { data?: { current_period_end?: number | null }[] };
  };
  const segundos = a?.current_period_end ?? a?.items?.data?.[0]?.current_period_end ?? null;
  if (typeof segundos !== "number" || !Number.isFinite(segundos) || segundos <= 0) return null;
  return new Date(segundos * 1000).toISOString();
}

/**
 * O fim do período que uma fatura declara, em ISO, ou nulo.
 *
 * ⚠️ Sai do período DECLARADO pela fatura, e nunca de assumir que todo plano é
 * mensal. Hoje todo preço cadastrado é mensal, mas o código nunca leu o
 * intervalo do preço: se alguém apontar uma variável de preço para um preço
 * anual, nada perceberia. Ler o período faz o caso anual aparecer como fato.
 *
 * Existe porque `invoice.paid` nunca atualizava a data de renovação — só o
 * evento de assinatura criada ou alterada fazia isso. Então a data envelhecia
 * depois da PRIMEIRA renovação, e era justamente a data que o sócio ia olhar.
 */
export function fimDoPeriodoDaFatura(fatura: unknown): string | null {
  const f = fatura as {
    lines?: { data?: { period?: { end?: number | null } }[] };
    period_end?: number | null;
  };
  const segundos = f?.lines?.data?.[0]?.period?.end ?? f?.period_end ?? null;
  if (typeof segundos !== "number" || !Number.isFinite(segundos) || segundos <= 0) return null;
  return new Date(segundos * 1000).toISOString();
}
