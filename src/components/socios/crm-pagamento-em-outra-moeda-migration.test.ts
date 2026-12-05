import { describe, expect, it } from 'vitest';
import { lerMigration } from './crm-migration-de-teste';

// ============================================================================
// O pagamento passa a saber a moeda do cliente (#567)
// ============================================================================
// Guardas de FORMA, como nas outras migrations do CRM: o risco aqui é abrir a
// porta para o peso colombiano e esquecer de garantir que o resto continua
// igual — ou que a linha em peso chega sem o IVA que a declaração precisa.
// ============================================================================

const MIGRATION = lerMigration('20261203120000_169_pagamento_em_outra_moeda.sql');

describe('a moeda do pagamento', () => {
  it('toda linha que já existe é real, e o padrão diz isso', () => {
    expect(MIGRATION).toMatch(/add column if not exists moeda text not null default 'BRL'/);
  });

  it('só as moedas que o webhook sabe ler entram', () => {
    expect(MIGRATION).toMatch(/check \(moeda in \('BRL', 'COP'\)\)/);
  });

  it('em real não há original; em outra moeda, original e IVA são obrigatórios', () => {
    expect(MIGRATION).toMatch(
      /moeda = 'BRL' and valor_original is null and iva_original is null/,
    );
    expect(MIGRATION).toMatch(/moeda <> 'BRL' and valor_original > 0 and iva_original >= 0/);
  });

  it('o país da cobrança é um código de duas letras', () => {
    expect(MIGRATION).toMatch(/pais_cobranca ~ '\^\[A-Z\]\{2\}\$'/);
  });

  it('nenhuma coluna existente é tocada', () => {
    // `valor` continua sendo reais: é o que a receita soma.
    expect(MIGRATION).not.toMatch(/alter column valor\b/);
    expect(MIGRATION).not.toMatch(/drop column/);
  });
});
