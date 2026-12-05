import { describe, expect, it } from 'vitest';
import { acessoAoRelatorio, type ReportAccessData } from './use-report-access';

// O relatório deixou de liberar 7 dias para quem acabou de se cadastrar (#580):
// era um teste sem cartão, e todo teste agora é o de 3 dias no Stripe.

const SEM_NADA: ReportAccessData = {
  analytics_subscription_status: 'free',
  betinho_subscription_status: 'free',
  has_report_access: false,
};

describe('acessoAoRelatorio', () => {
  it('cadastro recente, sem assinatura, não entra mais', () => {
    // O dado de cadastro nem é lido: não existe caminho por ele.
    expect(acessoAoRelatorio(SEM_NADA)).toEqual({ hasAccess: false, reason: null });
  });

  it('assinante entra, inclusive no teste com cartão (que chega como premium)', () => {
    expect(acessoAoRelatorio({ ...SEM_NADA, analytics_subscription_status: 'premium' })).toEqual({
      hasAccess: true,
      reason: 'premium',
    });
    expect(acessoAoRelatorio({ ...SEM_NADA, betinho_subscription_status: 'premium' }).hasAccess).toBe(true);
  });

  it('liberação manual continua valendo', () => {
    expect(acessoAoRelatorio({ ...SEM_NADA, has_report_access: true })).toEqual({
      hasAccess: true,
      reason: 'manual',
    });
  });
});
