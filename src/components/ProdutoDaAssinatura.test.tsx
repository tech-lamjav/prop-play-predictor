import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ProductSubscription } from '@/hooks/use-settings-data';
import { ProdutoDaAssinatura } from './ProdutoDaAssinatura';

/**
 * O que este arquivo protege (#590): o Futebol aparece em Configurações →
 * Assinatura com as datas certas, e quem cancelou não vê "Próxima cobrança" ao
 * lado de "Cancela em" — as duas juntas fazem a pessoa achar que vai ser
 * cobrada mesmo tendo cancelado.
 */

const produto = (extra: Partial<ProductSubscription> = {}): ProductSubscription => ({
  status: 'premium',
  periodEnd: null,
  cancelAt: null,
  cancelAtPeriodEnd: false,
  ...extra,
});

describe('ProdutoDaAssinatura', () => {
  it('assinante ativo vê a próxima cobrança', () => {
    render(<ProdutoDaAssinatura nome="Futebol" produto={produto({ periodEnd: '2026-12-10T15:00:00Z' })} />);
    expect(screen.getByText('Futebol')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByText('Próxima cobrança')).toBeInTheDocument();
    expect(screen.getByText('10/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('Cancela em')).toBeNull();
  });

  it('quem cancelou vê só quando o cancelamento vale', () => {
    render(
      <ProdutoDaAssinatura
        nome="Futebol"
        produto={produto({ periodEnd: '2026-12-10T15:00:00Z', cancelAt: '2026-12-10T15:00:00Z', cancelAtPeriodEnd: true })}
      />,
    );
    expect(screen.getByText('Cancela em')).toBeInTheDocument();
    expect(screen.queryByText('Próxima cobrança')).toBeNull();
  });

  it('sem acesso, nenhuma data velha', () => {
    render(
      <ProdutoDaAssinatura
        nome="Futebol"
        produto={produto({ status: 'free', periodEnd: '2026-12-10T15:00:00Z', cancelAt: '2026-12-10T15:00:00Z' })}
      />,
    );
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.queryByText('Próxima cobrança')).toBeNull();
    expect(screen.queryByText('Cancela em')).toBeNull();
  });

  it('sem dado nenhum, mostra Free', () => {
    render(<ProdutoDaAssinatura nome="Futebol" produto={undefined} />);
    expect(screen.getByText('Free')).toBeInTheDocument();
  });
});
