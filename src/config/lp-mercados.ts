import type { Idioma } from '@/i18n/idiomas';

// ============================================================================
// O mercado de cada landing de anúncio (#596)
// ============================================================================
// Cada LP é de UM mercado, e o mercado vai no endereço: o anúncio da Colômbia
// aponta para uma URL `co-…`, o do Brasil para uma `br-…`. Visitante de anúncio
// não tem conta, então não há país declarado para ler, e adivinhar o país pelo
// IP ou pelo idioma do navegador erraria justamente quem importa. O endereço
// não erra.
//
// O mercado decide duas coisas: o idioma com que a página ABRE (o seletor
// continua trocando o texto) e a MOEDA do preço, que não muda com o idioma.
//
// ⚠️ O PREÇO NÃO ENTRA NO CATÁLOGO (#540). O catálogo traduz a frase ao redor e
// recebe o valor já escrito por interpolação.
// ============================================================================

export type Mercado = 'co' | 'br';

/** O idioma com que a LP de cada mercado abre. */
export const IDIOMA_DO_MERCADO: Record<Mercado, Idioma> = {
  co: 'es',
  br: 'pt',
};

/**
 * Os preços do Essencial na LP, por mercado.
 *
 * `lancamento` é o que o checkout COBRA. No Brasil é o mesmo valor fixo do
 * /planos; na Colômbia vem da mesma variável que o /planos e o servidor usam
 * (`VITE_PRECO_COP_ESSENCIAL`), porque a tela nunca pode prometer um preço que o
 * servidor não cobra.
 *
 * `cheio` é o preço depois da promoção de lançamento, decidido em 08/12/2026:
 * R$ 49,90 e $ 49.900 COP. Hoje ele só aparece RISCADO. Quando a promoção
 * acabar, ele passa a ser o cobrado e precisa existir no Stripe.
 */
export interface PrecosDoMercado {
  lancamento: number | null;
  cheio: number | null;
}

function lerNumero(bruto: unknown): number | null {
  const n = Number(bruto);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const PRECOS_DA_LP: Record<Mercado, PrecosDoMercado> = {
  br: { lancamento: 39.9, cheio: 49.9 },
  co: { lancamento: lerNumero(import.meta.env.VITE_PRECO_COP_ESSENCIAL), cheio: 49900 },
};

/**
 * Até quando vale a promoção de lançamento na Colômbia, em `AAAA-MM-DD`.
 *
 * A lei de consumo colombiana (Ley 1480, art. 33) exige informar as condições
 * de tempo de uma promoção. Por isso, na Colômbia, SEM data configurada não
 * existe "de/por": a LP mostra só o preço. No Brasil a promoção é "por tempo
 * limitado" e dispensa a data.
 */
export const PROMO_CO_ATE: string | null = lerData(import.meta.env.VITE_LP_PROMO_CO_ATE);

function lerData(bruto: unknown): string | null {
  return typeof bruto === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bruto.trim()) ? bruto.trim() : null;
}

/** O preço como a pessoa lê: "R$ 39,90" ou "$ 39.900 COP". */
export function escreverPreco(mercado: Mercado, valor: number): string {
  if (mercado === 'co') {
    // Sem centavos: o peso colombiano não usa casas decimais na prática.
    return `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(valor)} COP`;
  }
  return `R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor)}`;
}

/** O que a LP mostra sobre o preço de um mercado. */
export interface PrecoDaLp {
  /** O preço cobrado depois do teste, já escrito. Nulo quando não configurado. */
  preco: string | null;
  /** O preço cheio riscado, quando a promoção pode ser mostrada. */
  cheio: string | null;
  /**
   * O rótulo da promoção: "tempo limitado" (br) ou a data final (co, em
   * `DD/MM/AAAA`). Nulo quando não há promoção a mostrar.
   */
  promocao: { tipo: 'tempoLimitado' } | { tipo: 'ate'; data: string } | null;
  /** O preço inclui IVA (só Colômbia). */
  comIva: boolean;
}

/**
 * O preço da LP de um mercado. PURA: os preços e a data entram por parâmetro,
 * para o teste não depender das variáveis de ambiente.
 */
export function precoDaLp(
  mercado: Mercado,
  precos: Record<Mercado, PrecosDoMercado> = PRECOS_DA_LP,
  promoCoAte: string | null = PROMO_CO_ATE,
  hoje: Date = new Date(),
): PrecoDaLp {
  const { lancamento, cheio } = precos[mercado];
  const comIva = mercado === 'co';
  if (!lancamento) return { preco: null, cheio: null, promocao: null, comIva };

  const preco = escreverPreco(mercado, lancamento);
  const temDesconto = !!cheio && cheio > lancamento;

  if (!temDesconto) return { preco, cheio: null, promocao: null, comIva };

  if (mercado === 'br') {
    return { preco, cheio: escreverPreco(mercado, cheio), promocao: { tipo: 'tempoLimitado' }, comIva };
  }

  // Colômbia: só com data, e só enquanto ela não passou. Promoção vencida que
  // continua no ar é exatamente o "de/por" fictício que a lei proíbe.
  if (!promoCoAte || promoVencida(promoCoAte, hoje)) {
    return { preco, cheio: null, promocao: null, comIva };
  }
  const [a, m, d] = promoCoAte.split('-');
  return { preco, cheio: escreverPreco(mercado, cheio), promocao: { tipo: 'ate', data: `${d}/${m}/${a}` }, comIva };
}

/** A promoção vale até o fim do dia informado. */
function promoVencida(ate: string, hoje: Date): boolean {
  const [a, m, d] = ate.split('-').map(Number);
  const fimDoDia = new Date(a, m - 1, d, 23, 59, 59, 999);
  return hoje.getTime() > fimDoDia.getTime();
}
