/**
 * Com que parâmetros o portal do Stripe abre (#597).
 *
 * Dois modos:
 *   · o normal, que abre o portal inteiro ("Gerenciar assinatura");
 *   · o de cancelamento, que cai direto na confirmação do cancelamento
 *     (`flow_data` do tipo `subscription_cancel`). São 2 cliques: o botão na
 *     nossa tela e a confirmação na do Stripe.
 *
 * ⚠️ QUANDO o cancelamento vale (no fim do período, #573) não sai daqui: é a
 * configuração do portal no painel do Stripe que decide.
 */
import { acessoDaSituacao } from "./situacao-do-stripe.ts";

export interface AssinaturaDoCliente {
  id: string;
  status?: string | null;
  cancel_at_period_end?: boolean | null;
  cancel_at?: number | null;
}

/**
 * Qual assinatura o fluxo de cancelamento encerra, ou nulo se não há nenhuma.
 *
 * Só vale a que está ativa ou em teste E ainda não tem cancelamento marcado —
 * o Stripe recusa o fluxo para as outras. Entre várias, ganha a que está
 * gravada na conta, que é a que a tela de assinatura está mostrando.
 */
export function assinaturaParaCancelar(
  assinaturas: AssinaturaDoCliente[],
  idGravado?: string | null,
): string | null {
  const cancelaveis = assinaturas.filter(
    (a) => acessoDaSituacao(a.status) === "premium" && !a.cancel_at_period_end && !a.cancel_at,
  );
  const escolhida = cancelaveis.find((a) => a.id === idGravado) ?? cancelaveis[0];
  return escolhida?.id ?? null;
}

export function parametrosDoPortal(entrada: {
  customerId: string;
  siteUrl: string;
  /** A assinatura a cancelar. Sem ela, abre o portal normal. */
  cancelar?: string | null;
}) {
  const { customerId, siteUrl, cancelar } = entrada;
  if (!cancelar) {
    return { customer: customerId, return_url: `${siteUrl}/settings` };
  }
  const volta = `${siteUrl}/settings?secao=assinatura`;
  return {
    customer: customerId,
    return_url: volta,
    flow_data: {
      type: "subscription_cancel" as const,
      subscription_cancel: { subscription: cancelar },
      // Confirmou, volta para a tela de assinatura em vez de parar no Stripe.
      after_completion: { type: "redirect" as const, redirect: { return_url: volta } },
    },
  };
}
