/**
 * Se este checkout leva o teste grátis de 3 dias, e com que parâmetros.
 *
 * ============================================================================
 * O teste mudou de lugar (#573)
 * ============================================================================
 * Até 05/12/2026 o teste era do BANCO: 48 horas, sem cartão, largadas na
 * primeira vez que a pessoa abria o futebol. Agora ele é do STRIPE: a pessoa
 * cadastra o cartão no checkout, tem 3 dias de acesso completo e é cobrada
 * sozinha no fim, se não cancelar. Vale para todos os planos de assinatura,
 * em real e em peso.
 *
 * ============================================================================
 * Um teste por pessoa, para sempre
 * ============================================================================
 * Três históricos tiram o direito ao teste, e qualquer um basta:
 *
 *   1. o teste antigo do banco (`futebol_trial_started_at` preenchido) — quem
 *      já testou sem cartão vai direto para a cobrança, decisão de 05/12/2026;
 *   2. uma situação de assinatura gravada pelo webhook — já foi assinante, ou
 *      já esteve no teste novo;
 *   3. qualquer assinatura anterior do cliente no Stripe, em qualquer situação.
 *
 * O terceiro existe porque o banco pode não saber: o webhook pode ter falhado,
 * a linha pode ter sido limpa. O Stripe é a fonte de verdade de "já assinou".
 *
 * ⚠️ Na dúvida, SEM teste. Se a consulta ao Stripe falhar, o checkout segue
 * cobrando direto: dar um segundo teste é dar produto de graça a quem já
 * testou, e ninguém reclama disso — é o mesmo raciocínio de `camposDoPlano`.
 *
 * Sem rede, sem ambiente: entra o histórico, sai a decisão.
 */

/** A duração do teste com cartão, decidida em 05/12/2026. */
export const DIAS_DE_TESTE = 3;

export interface HistoricoDoTeste {
  /** É assinatura (e não pagamento único, como o bolão). */
  ehAssinatura: boolean;
  /** `futebol_trial_started_at` da pessoa: o teste antigo, sem cartão. */
  testeAntigoComecouEm: string | null | undefined;
  /** `stripe_subscription_status` gravado pelo webhook. */
  situacaoDeAssinaturaGravada: string | null | undefined;
  /**
   * Quantas assinaturas o cliente já teve no Stripe, em qualquer situação.
   * Nulo quando a consulta não pôde ser feita — e aí não há teste.
   */
  assinaturasAnterioresNoStripe: number | null;
}

export type DecisaoDoTeste =
  | { tipo: "com_teste"; dias: number }
  | { tipo: "sem_teste"; motivo: string };

function preenchido(v: string | null | undefined): boolean {
  return (v ?? "").trim() !== "";
}

export function testeDoCheckout(h: HistoricoDoTeste): DecisaoDoTeste {
  if (!h.ehAssinatura) return { tipo: "sem_teste", motivo: "pagamento unico" };
  if (preenchido(h.testeAntigoComecouEm)) {
    return { tipo: "sem_teste", motivo: "ja usou o teste antigo" };
  }
  if (preenchido(h.situacaoDeAssinaturaGravada)) {
    return { tipo: "sem_teste", motivo: "ja teve assinatura" };
  }
  if (h.assinaturasAnterioresNoStripe === null) {
    return { tipo: "sem_teste", motivo: "historico do stripe indisponivel" };
  }
  if (h.assinaturasAnterioresNoStripe > 0) {
    return { tipo: "sem_teste", motivo: "ja teve assinatura no stripe" };
  }
  return { tipo: "com_teste", dias: DIAS_DE_TESTE };
}

/**
 * A sessão de checkout que voltou libera o acesso?
 *
 * Antes do teste, só `paid` liberava. Com o teste, a assinatura nasce sem
 * cobrança e o Stripe devolve `no_payment_required` — e quem acabou de
 * cadastrar o cartão ficava em "verificando" até o webhook chegar.
 *
 * ⚠️ `no_payment_required` só vale em ASSINATURA concluída. Em pagamento único
 * (bolão) ele não existe no fluxo normal, e aceitar ali abriria a porta para
 * uma sessão de valor zero liberar o produto sem cartão nenhum.
 */
export function sessaoLiberaAcesso(sessao: {
  status?: string | null;
  mode?: string | null;
  payment_status?: string | null;
}): boolean {
  if (sessao.payment_status === "paid") return true;
  return (
    sessao.payment_status === "no_payment_required" &&
    sessao.mode === "subscription" &&
    sessao.status === "complete"
  );
}

/**
 * O pedaço de `subscription_data` que liga o teste.
 *
 * `missing_payment_method: cancel` é a rede para o caso que não deveria
 * acontecer: o checkout já exige o cartão (`payment_method_collection:
 * always`), mas se o teste terminar sem meio de pagamento, a assinatura é
 * cancelada em vez de virar uma fatura em aberto com acesso pendurado.
 */
export function parametrosDoTeste(d: DecisaoDoTeste): {
  trial_period_days: number;
  trial_settings: { end_behavior: { missing_payment_method: "cancel" } };
} | null {
  if (d.tipo !== "com_teste") return null;
  return {
    trial_period_days: d.dias,
    trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
  };
}
