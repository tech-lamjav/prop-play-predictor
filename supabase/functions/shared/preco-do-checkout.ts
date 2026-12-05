/**
 * Em que preço, e com que imposto, uma conta é cobrada no checkout.
 *
 * ============================================================================
 * Por que existe
 * ============================================================================
 * A venda na Colômbia (#565) é cobrada em peso colombiano, com o IVA de 19%
 * DENTRO do preço. O front continua pedindo o plano pelo preço em real, que é o
 * que ele conhece; quem troca pelo preço em peso é o servidor, olhando o país
 * que a pessoa declarou no cadastro.
 *
 * Decidir aqui, e não no front, é o que impede o erro caro: um colombiano
 * cobrado em real é uma venda colombiana sem IVA recolhido.
 *
 * O país é o DECLARADO no cadastro, e não o do IP. A origem observada serve de
 * prova, e não de regra de preço — quem viaja continua pagando na moeda dele.
 *
 * Sem rede, sem ambiente: entra o preço pedido, o país e a configuração, sai o
 * que cobrar ou uma recusa com motivo.
 */

export interface PrecosEmPeso {
  /** O preço em peso de cada plano, indexado pelo preço em real do mesmo plano. */
  porPrecoEmReais: Record<string, string>;
  /** A alíquota de imposto do Stripe: IVA de 19%, inclusiva. */
  aliquotaIva: string | null;
}

export type EscolhaDoPreco =
  | {
      tipo: "cobrar";
      priceId: string;
      moeda: "BRL" | "COP";
      /** A alíquota a aplicar no item, quando a cobrança é em peso. */
      aliquotaIva: string | null;
      /** Nome e endereço de cobrança obrigatórios: a fatura vale como Invoice. */
      exigirEndereco: boolean;
    }
  | { tipo: "recusa"; motivo: string };

const COLOMBIA = "CO";

export function precoDoCheckout(
  priceIdPedido: string,
  paisDeclarado: string | null | undefined,
  precos: PrecosEmPeso,
): EscolhaDoPreco {
  const ehColombia = (paisDeclarado ?? "").trim().toUpperCase() === COLOMBIA;
  const precosEmPeso = new Set(Object.values(precos.porPrecoEmReais));

  if (!ehColombia) {
    // O preço em peso sem a alíquota viraria fatura em peso sem imposto, que o
    // registro de pagamentos recusa: cobrança feita e dinheiro fora do registro.
    if (precosEmPeso.has(priceIdPedido)) {
      return { tipo: "recusa", motivo: "preco em peso so para conta colombiana" };
    }
    return {
      tipo: "cobrar",
      priceId: priceIdPedido,
      moeda: "BRL",
      aliquotaIva: null,
      exigirEndereco: false,
    };
  }

  const emPeso = precosEmPeso.has(priceIdPedido)
    ? priceIdPedido
    : precos.porPrecoEmReais[priceIdPedido];
  if (!emPeso) return { tipo: "recusa", motivo: "plano sem preco em peso" };
  if (!precos.aliquotaIva) return { tipo: "recusa", motivo: "sem aliquota de IVA configurada" };

  return {
    tipo: "cobrar",
    priceId: emPeso,
    moeda: "COP",
    aliquotaIva: precos.aliquotaIva,
    exigirEndereco: true,
  };
}
