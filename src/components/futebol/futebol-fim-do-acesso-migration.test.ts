import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { comando, lerMigration } from '../socios/crm-migration-de-teste';

// ============================================================================
// O futebol sabe quando a assinatura acaba (#589, #590)
// ============================================================================
// A 175 cria as três colunas de metadados do futebol (o webhook passa a
// gravá-las) e faz `get_futebol_access` devolver `acesso_ate` para quem
// cancelou. A data é só informação: nunca vira portão.
// ============================================================================

const MIGRATION = lerMigration('20261208100000_175_futebol_fim_do_acesso.sql');
const SHAPE = readFileSync(resolve(__dirname, '../../../docs/futebol-prod-deploy.sql'), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/--.*$/gm, '');

const ACESSO = comando(MIGRATION, /create or replace function public\.get_futebol_access/i, '$function$;');
const ACESSO_NO_SHAPE = comando(SHAPE, /create or replace function public\.get_futebol_access/i, 'end $function$');

const COLUNAS = [
  'futebol_subscription_period_end timestamptz',
  'futebol_subscription_cancel_at timestamptz',
  'futebol_subscription_cancel_at_period_end boolean not null default false',
];

describe('as colunas do futebol (175)', () => {
  it.each(COLUNAS)('%s nasce na migration e no shape file', (coluna) => {
    const re = new RegExp(`add column if not exists ${coluna.replace(/ /g, '\\s+')}`, 'i');
    expect(MIGRATION).toMatch(re);
    expect(SHAPE).toMatch(re);
  });
});

describe.each([
  ['migration 175', ACESSO],
  ['shape file', ACESSO_NO_SHAPE],
])('get_futebol_access na %s', (_onde, copia) => {
  it('lê a data do cancelamento do futebol', () => {
    expect(copia).toMatch(/futebol_subscription_cancel_at/i);
  });

  it('devolve acesso_ate só para o assinante, e nunca uma data passada', () => {
    const assinante = comando(copia ?? '', /if v_status = 'premium' then/i, "'acesso_ate',v_cancela_em);");
    expect(assinante).toMatch(/v_cancela_em <= now\(\)/i);
    expect(assinante).toMatch(/'state','subscribed'/);
  });

  it('a data não vira portão: o assinante cancelado segue com acesso', () => {
    expect(copia).toMatch(/'state','subscribed','unlocked',true/);
    expect(copia).not.toMatch(/update public\.users/i);
  });

  it('o resto do contrato da 173 continua', () => {
    expect(copia).toMatch(/'state'\s*,\s*'locked'/);
    expect(copia).toMatch(/'com_cartao'\s*,\s*true/);
    expect(copia).toMatch(/'state'\s*,\s*'expired'/);
  });
});
