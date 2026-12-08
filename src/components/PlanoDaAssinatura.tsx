import { useTranslation } from 'react-i18next';
import { format, isValid, parseISO } from 'date-fns';
import type { SubscriptionDetails } from '@/hooks/use-settings-data';
import { datasDoPlano, planoDaConta } from '@/lib/plano-da-conta';
import { localeDoDateFns } from '@/utils/locale-do-date-fns';

function dataCurta(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    const date = parseISO(iso);
    return isValid(date) ? format(date, 'dd/MM/yyyy', { locale: localeDoDateFns() }) : null;
  } catch {
    return null;
  }
}

/**
 * O plano da conta no card de Assinatura das Configurações, com o MESMO nome
 * e a mesma frase da página de planos (Grátis, Entrada, Essencial, Completo).
 *
 * Uma data só, a que importa agora:
 *   · cancelou → "Acesso até" (sem cobrança nenhuma pela frente);
 *   · no teste com cartão → "Fim do teste" (é o dia da primeira cobrança);
 *   · assinante → "Próxima cobrança".
 *
 * Nunca duas: "Próxima cobrança 10/12" ao lado de "Cancela em 10/12" fazia a
 * pessoa achar que ia ser cobrada mesmo tendo cancelado.
 */
export function PlanoDaAssinatura({ subscription }: { subscription: SubscriptionDetails | null | undefined }) {
  const { t } = useTranslation(['conta', 'planos']);
  const plano = planoDaConta(subscription);
  const datas = datasDoPlano(subscription);

  const nome = plano === 'nbaAntigo'
    ? t('conta:configuracoes.assinatura.planoNbaAntigo')
    : t(`planos:planos.cartoes.${plano}.nome`);
  const chamada = plano === 'nbaAntigo' ? null : t(`planos:planos.cartoes.${plano}.chamada`);

  const cancelaEm = dataCurta(datas?.cancelAt);
  const proxima = cancelaEm ? null : dataCurta(datas?.periodEnd);
  const linha = cancelaEm
    ? { rotulo: t('conta:configuracoes.assinatura.acessoAte'), data: cancelaEm, alerta: true }
    : proxima
      ? {
          rotulo: subscription?.emTeste
            ? t('conta:configuracoes.assinatura.fimDoTeste')
            : t('conta:configuracoes.assinatura.proximaCobranca'),
          data: proxima,
          alerta: false,
        }
      : null;

  return (
    <div className="space-y-2 rounded-lg border border-line p-4">
      <div className="flex justify-between items-center">
        <span className="text-sm text-ink-2">{t('conta:configuracoes.assinatura.seuPlano')}</span>
        <span className="font-semibold">{nome}</span>
      </div>
      {chamada && <p className="text-sm text-ink-2">{chamada}</p>}
      {linha && (
        <div className="flex justify-between items-center pt-1">
          <span className="text-sm text-ink-2">{linha.rotulo}</span>
          <span className={`text-sm ${linha.alerta ? 'text-amber-2' : ''}`}>{linha.data}</span>
        </div>
      )}
    </div>
  );
}
