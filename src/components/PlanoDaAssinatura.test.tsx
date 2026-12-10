import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ProductSubscription, SubscriptionDetails } from '@/hooks/use-settings-data';
import { datasDoPlano, planoDaConta } from '@/lib/plano-da-conta';
import { PlanoDaAssinatura } from './PlanoDaAssinatura';

/**
 * O que este arquivo protege: Configurações → Assinatura fala o nome do plano
 * que a pessoa comprou (o mesmo da página de planos), e não "Futebol Premium,
 * Betinho Premium, NBA Free". E mostra UMA data, a que importa agora.
 */

const livre: ProductSubscription = { status: 'free', periodEnd: null, cancelAt: null, cancelAtPeriodEnd: false };
const pago = (extra: Partial<ProductSubscription> = {}): ProductSubscription => ({
  status: 'premium', periodEnd: null, cancelAt: null, cancelAtPeriodEnd: false, ...extra,
});

function conta(extra: Partial<SubscriptionDetails> = {}): SubscriptionDetails {
  return { futebol: livre, betinho: livre, analytics: livre, hasStripeCustomer: false, emTeste: false, situacaoNoStripe: null, ...extra };
}

describe('planoDaConta', () => {
  it('lê a escada pelos acessos', () => {
    expect(planoDaConta(conta())).toBe('gratis');
    expect(planoDaConta(conta({ betinho: pago() }))).toBe('entrada');
    expect(planoDaConta(conta({ futebol: pago(), betinho: pago() }))).toBe('essencial');
    expect(planoDaConta(conta({ futebol: pago(), betinho: pago(), analytics: pago() }))).toBe('completo');
  });

  it('a NBA vendida sozinha, antes da escada, não vira Completo', () => {
    expect(planoDaConta(conta({ analytics: pago() }))).toBe('nbaAntigo');
  });

  it('o futebol dado à mão, sem o Betinho, ainda é o Essencial', () => {
    expect(planoDaConta(conta({ futebol: pago() }))).toBe('essencial');
  });

  it('sem dado, Grátis', () => {
    expect(planoDaConta(null)).toBe('gratis');
  });
});

describe('datasDoPlano', () => {
  it('sai do produto que define o plano', () => {
    const futebol = pago({ periodEnd: '2026-12-10T15:00:00Z' });
    expect(datasDoPlano(conta({ futebol, betinho: pago({ periodEnd: '2026-01-01T00:00:00Z' }) }))).toBe(futebol);
  });

  it('sem data no principal, vale o próximo produto do plano com data', () => {
    const betinho = pago({ periodEnd: '2026-12-10T15:00:00Z' });
    expect(datasDoPlano(conta({ futebol: pago(), betinho }))).toBe(betinho);
  });

  it('Grátis não tem data', () => {
    expect(datasDoPlano(conta())).toBeNull();
  });
});

describe('PlanoDaAssinatura', () => {
  it('mostra o nome e a frase da página de planos', () => {
    render(<PlanoDaAssinatura subscription={conta({ futebol: pago(), betinho: pago() })} />);
    expect(screen.getByText('Essencial')).toBeInTheDocument();
    expect(screen.getByText('Futebol completo + a banca no automático.')).toBeInTheDocument();
    expect(screen.queryByText(/Premium|Free/)).toBeNull();
  });

  it('assinante vê a próxima cobrança', () => {
    render(<PlanoDaAssinatura subscription={conta({ futebol: pago({ periodEnd: '2026-12-10T15:00:00Z' }), betinho: pago() })} />);
    expect(screen.getByText('Próxima cobrança')).toBeInTheDocument();
    expect(screen.getByText('10/12/2026')).toBeInTheDocument();
  });

  it('no teste com cartão, a data é o fim do teste', () => {
    render(
      <PlanoDaAssinatura
        subscription={conta({ emTeste: true, futebol: pago({ periodEnd: '2026-12-10T15:00:00Z' }), betinho: pago() })}
      />,
    );
    expect(screen.getByText('Fim do teste grátis e 1ª cobrança')).toBeInTheDocument();
    expect(screen.queryByText('Próxima cobrança')).toBeNull();
  });

  it('quem cancelou vê só até quando tem acesso', () => {
    const futebol = pago({ periodEnd: '2026-12-10T15:00:00Z', cancelAt: '2026-12-10T15:00:00Z', cancelAtPeriodEnd: true });
    render(<PlanoDaAssinatura subscription={conta({ emTeste: true, futebol, betinho: pago() })} />);
    expect(screen.getByText('Cancelado · acesso até')).toBeInTheDocument();
    expect(screen.queryByText('Próxima cobrança')).toBeNull();
    expect(screen.queryByText(/Fim do teste/)).toBeNull();
  });

  it('Grátis aparece pelo nome, sem data', () => {
    render(<PlanoDaAssinatura subscription={conta()} />);
    expect(screen.getByText('Grátis')).toBeInTheDocument();
    expect(screen.queryByText('Próxima cobrança')).toBeNull();
  });

  it('a NBA antiga tem nome próprio', () => {
    render(<PlanoDaAssinatura subscription={conta({ analytics: pago() })} />);
    expect(screen.getByText('Análise NBA (plano antigo)')).toBeInTheDocument();
  });
});
