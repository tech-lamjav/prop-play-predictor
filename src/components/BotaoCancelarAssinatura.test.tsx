import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from 'i18next';
import contaEs from '@/i18n/locales/es/conta.json';
import type { ProductSubscription, SubscriptionDetails } from '@/hooks/use-settings-data';
import { stripeService } from '@/services/stripe.service';
import { BotaoCancelarAssinatura } from './BotaoCancelarAssinatura';

/**
 * O que este arquivo protege: o "Cancelar assinatura" aparece só para quem tem
 * o que cancelar, e pede o portal já no modo de cancelamento (#597).
 */

vi.mock('@/services/stripe.service', () => ({
  stripeService: { createCustomerPortalSession: vi.fn() },
}));

const livre: ProductSubscription = { status: 'free', periodEnd: null, cancelAt: null, cancelAtPeriodEnd: false };
const pago: ProductSubscription = { ...livre, status: 'premium' };

function conta(extra: Partial<SubscriptionDetails> = {}): SubscriptionDetails {
  return {
    futebol: pago, betinho: pago, analytics: livre,
    hasStripeCustomer: true, emTeste: false, situacaoNoStripe: 'active', ...extra,
  };
}

const botao = () => screen.queryByRole('button', { name: 'Cancelar assinatura' });

describe('BotaoCancelarAssinatura', () => {
  afterEach(async () => {
    await act(() => i18n.changeLanguage('pt'));
  });

  it.each(['active', 'trialing'])('aparece com a assinatura %s', (situacaoNoStripe) => {
    render(<BotaoCancelarAssinatura subscription={conta({ situacaoNoStripe })} />);
    expect(botao()).toBeInTheDocument();
  });

  it.each([null, 'canceled', 'past_due'])('não aparece com a situação %s', (situacaoNoStripe) => {
    render(<BotaoCancelarAssinatura subscription={conta({ situacaoNoStripe })} />);
    expect(botao()).toBeNull();
  });

  it('não aparece para quem já cancelou e usa até o fim do período', () => {
    const futebol = { ...pago, cancelAt: '2026-12-10T15:00:00Z' };
    render(<BotaoCancelarAssinatura subscription={conta({ situacaoNoStripe: 'trialing', futebol })} />);
    expect(botao()).toBeNull();
  });

  it('o clique abre o portal no modo de cancelamento', async () => {
    // Promessa que não resolve: o jsdom não navega para o Stripe.
    vi.mocked(stripeService.createCustomerPortalSession).mockReturnValue(new Promise(() => {}));
    render(<BotaoCancelarAssinatura subscription={conta()} />);
    fireEvent.click(botao()!);
    await waitFor(() => expect(stripeService.createCustomerPortalSession).toHaveBeenCalledWith('cancelamento'));
  });

  it('fala espanhol', async () => {
    i18n.addResourceBundle('es', 'conta', contaEs);
    await act(() => i18n.changeLanguage('es'));
    render(<BotaoCancelarAssinatura subscription={conta()} />);
    expect(await screen.findByRole('button', { name: 'Cancelar suscripción' })).toBeInTheDocument();
  });
});
