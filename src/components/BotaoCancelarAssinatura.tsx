import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { SubscriptionDetails } from '@/hooks/use-settings-data';
import { useToast } from '@/hooks/use-toast';
import { podeCancelarAssinatura } from '@/lib/plano-da-conta';
import { stripeService } from '@/services/stripe.service';

/**
 * O primeiro dos 2 cliques do cancelamento (#597). O segundo é a confirmação
 * na tela do Stripe, para onde este botão leva direto.
 */
export function BotaoCancelarAssinatura({ subscription }: { subscription: SubscriptionDetails | null | undefined }) {
  const { t } = useTranslation('conta');
  const { toast } = useToast();
  const [abrindo, setAbrindo] = useState(false);

  if (!podeCancelarAssinatura(subscription)) return null;

  const cancelar = async () => {
    setAbrindo(true);
    try {
      window.location.href = await stripeService.createCustomerPortalSession('cancelamento');
    } catch (err) {
      toast({
        title: t('configuracoes.erro'),
        description: err instanceof Error ? err.message : t('configuracoes.assinatura.toastErroTexto'),
        variant: 'destructive',
      });
      setAbrindo(false);
    }
  };

  return (
    <Button variant="ghost" onClick={cancelar} disabled={abrindo} className="text-ink-2">
      {abrindo ? t('configuracoes.assinatura.abrindo') : t('configuracoes.assinatura.cancelar')}
    </Button>
  );
}
