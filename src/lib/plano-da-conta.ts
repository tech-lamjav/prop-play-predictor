import type { ProductSubscription, SubscriptionDetails } from '@/hooks/use-settings-data';

/**
 * Qual dos planos vendidos a conta tem, a partir dos acessos gravados.
 *
 * O banco guarda um acesso POR PRODUTO (futebol, Betinho, NBA), mas a venda é
 * em escada: Entrada (só o Betinho), Essencial (futebol + Betinho) e Completo
 * (os três). A tela de Configurações listava os produtos, e quem pagou o
 * Essencial via "Futebol Premium, Betinho Premium, NBA Free" — três linhas
 * que não batem com nada que a pessoa comprou. Aqui o acesso vira o nome que
 * está na página de planos.
 *
 * Lê os ACESSOS, e não o `subscription_product_type` da assinatura: o acesso
 * dado à mão pelo sócio no CRM não passa pelo Stripe e não grava esse campo.
 *
 * `nbaAntigo` é quem comprou a plataforma de NBA sozinha, antes da escada. O
 * plano não existe mais na página, mas a assinatura segue viva.
 */
export type PlanoDaConta = 'gratis' | 'entrada' | 'essencial' | 'completo' | 'nbaAntigo';

export function planoDaConta(sub: SubscriptionDetails | null | undefined): PlanoDaConta {
  if (!sub) return 'gratis';
  const futebol = sub.futebol?.status === 'premium';
  const betinho = sub.betinho?.status === 'premium';
  const nba = sub.analytics?.status === 'premium';
  if (futebol && nba) return 'completo';
  if (futebol) return 'essencial';
  if (nba) return 'nbaAntigo';
  if (betinho) return 'entrada';
  return 'gratis';
}

/**
 * De qual produto saem as datas do plano: o que define o plano. Os produtos de
 * um mesmo plano vêm da mesma assinatura e têm as mesmas datas, mas o acesso
 * dado à mão pode ter só um deles preenchido — então, sem data no principal,
 * vale o primeiro produto do plano que tiver.
 */
export function datasDoPlano(sub: SubscriptionDetails | null | undefined): ProductSubscription | null {
  if (!sub) return null;
  const ordem: Record<PlanoDaConta, (keyof Pick<SubscriptionDetails, 'futebol' | 'betinho' | 'analytics'>)[]> = {
    gratis: [],
    entrada: ['betinho'],
    essencial: ['futebol', 'betinho'],
    completo: ['analytics', 'futebol', 'betinho'],
    nbaAntigo: ['analytics'],
  };
  const produtos = ordem[planoDaConta(sub)].map((p) => sub[p]).filter((p) => p?.status === 'premium');
  return produtos.find((p) => p.periodEnd || p.cancelAt) ?? produtos[0] ?? null;
}

/**
 * Se há o que cancelar no Stripe: assinatura ativa ou em teste, sem
 * cancelamento já marcado (#597). Acesso dado à mão não tem situação no Stripe.
 */
export function podeCancelarAssinatura(sub: SubscriptionDetails | null | undefined): boolean {
  if (sub?.situacaoNoStripe !== 'active' && sub?.situacaoNoStripe !== 'trialing') return false;
  const datas = datasDoPlano(sub);
  return !datas?.cancelAt && !datas?.cancelAtPeriodEnd;
}
