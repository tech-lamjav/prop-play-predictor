import { useTranslation } from 'react-i18next';
import { format, isValid, parseISO } from 'date-fns';
import type { ProductSubscription } from '@/hooks/use-settings-data';
import { localeDoDateFns } from '@/utils/locale-do-date-fns';

function dataCurta(iso: string | null): string {
  if (!iso) return '—';
  try {
    const date = parseISO(iso);
    return isValid(date) ? format(date, 'dd/MM/yyyy', { locale: localeDoDateFns() }) : '—';
  } catch {
    return '—';
  }
}

/**
 * Um produto no card de Assinatura das Configurações: plano, e a próxima
 * cobrança OU a data em que o cancelamento vale.
 *
 * Nunca as duas ao mesmo tempo. Quem cancelou não tem próxima cobrança, e
 * mostrar "Próxima cobrança 10/12" ao lado de "Cancela em 10/12" fazia a
 * pessoa achar que ia ser cobrada mesmo cancelando (#590).
 *
 * As datas só aparecem para quem é Premium: depois que o acesso cai, um
 * "Cancela em" de uma assinatura que já acabou é informação velha.
 */
export function ProdutoDaAssinatura({ nome, produto }: { nome: string; produto: ProductSubscription | undefined }) {
  const { t } = useTranslation('conta');
  const premium = produto?.status === 'premium';
  // Basta a data: o Stripe preenche `cancel_at` tanto no cancelamento para o
  // fim do período quanto no agendado para um dia qualquer.
  const cancelada = premium && !!produto?.cancelAt;
  const proxima = premium && !cancelada ? produto?.periodEnd ?? null : null;

  return (
    <div className="space-y-2 rounded-lg border border-line p-4">
      <h4 className="font-medium text-sm">{nome}</h4>
      <div className="flex justify-between items-center">
        <span className="text-sm text-ink-2">{t('configuracoes.assinatura.plano')}</span>
        <span className="font-medium">{premium ? 'Premium' : 'Free'}</span>
      </div>
      {proxima && (
        <div className="flex justify-between items-center">
          <span className="text-sm text-ink-2">{t('configuracoes.assinatura.proximaCobranca')}</span>
          <span className="text-sm">{dataCurta(proxima)}</span>
        </div>
      )}
      {cancelada && (
        <div className="flex justify-between items-center">
          <span className="text-sm text-ink-2">{t('configuracoes.assinatura.cancelaEm')}</span>
          <span className="text-sm text-amber-2">{dataCurta(produto?.cancelAt ?? null)}</span>
        </div>
      )}
    </div>
  );
}
