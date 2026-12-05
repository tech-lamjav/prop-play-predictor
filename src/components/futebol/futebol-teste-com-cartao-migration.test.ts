import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { comando, lerMigration } from '../socios/crm-migration-de-teste';

// ============================================================================
// O futebol para de dar 48 horas ao abrir (#576)
// ============================================================================
// O teste grátis passou a ser do Stripe: 3 dias, com cartão no checkout
// (#573). `get_futebol_access` deixa de largar relógio, passa a dizer se a
// pessoa ainda pode testar, e mostra o teste com cartão como `trial`.
//
// Quem já tinha relógio gravado — teste antigo no meio, ou dado pelo sócio —
// segue exatamente como estava. Decisão de 05/12/2026.
// ============================================================================

const COLUNA = lerMigration('20261205140000_172_fim_do_teste_do_stripe.sql');
const MIGRATION = lerMigration('20261205150000_173_futebol_teste_com_cartao.sql');
const SHAPE = readFileSync(resolve(__dirname, '../../../docs/futebol-prod-deploy.sql'), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/--.*$/gm, '');

const ACESSO = comando(MIGRATION, /create or replace function public\.get_futebol_access/i, '$function$;');
const ACESSO_NO_SHAPE = comando(SHAPE, /create or replace function public\.get_futebol_access/i, 'end $function$');

// A migration e o shape file de provisão: ambiente novo não pode nascer com a
// versão que dá 48 horas sem cartão.
const AS_DUAS_COPIAS: [string, string | null][] = [
  ['migration 173', ACESSO],
  ['shape file', ACESSO_NO_SHAPE],
];

describe('a coluna do fim do teste com cartão (172)', () => {
  it('nasce na tabela de usuários e se explica', () => {
    expect(COLUNA).toMatch(/alter table public\.users[\s\S]*?add column if not exists stripe_trial_ends_at timestamptz/i);
    expect(COLUNA).toMatch(/comment on column public\.users\.stripe_trial_ends_at/i);
  });

  it('existe também no shape file', () => {
    expect(SHAPE).toMatch(/add column if not exists stripe_trial_ends_at timestamptz/i);
    expect(SHAPE).toMatch(/add column if not exists stripe_subscription_status text/i);
  });
});

describe.each(AS_DUAS_COPIAS)('get_futebol_access na %s', (_onde, copia) => {
  it('existe', () => {
    expect(copia).not.toBeNull();
  });

  it('não larga mais relógio nenhum', () => {
    // O coração do ticket: abrir o módulo não grava teste. Sem isto, quem
    // abre o futebol ganharia 48 horas sem cartão e nunca passaria pelo
    // checkout com teste.
    expect(copia).not.toMatch(/update public\.users/i);
    expect(copia).not.toMatch(/v_started\s*:=\s*now\(\)/i);
  });

  it('devolve locked para quem não tem relógio e não assina', () => {
    const semRelogio = comando(copia ?? '', /if v_started is null then/i, 'end if;');
    expect(semRelogio).toMatch(/'state'\s*,\s*'locked'/);
    expect(semRelogio).toMatch(/'unlocked'\s*,\s*false/);
  });

  it('diz se a pessoa ainda pode testar, pelo histórico do banco', () => {
    expect(copia).toMatch(/v_teste_disponivel\s*:=\s*v_started is null and/i);
    expect(copia).toMatch(/stripe_subscription_status/i);
    expect(copia).toMatch(/'teste_disponivel'/);
  });

  it('mostra o teste com cartão como trial, contando até a cobrança', () => {
    expect(copia).toMatch(/v_situacao\s*=\s*'trialing'/i);
    expect(copia).toMatch(/stripe_trial_ends_at/i);
    expect(copia).toMatch(/'com_cartao'\s*,\s*true/);
  });

  it('mantém o relógio antigo para quem já tinha', () => {
    // Quem está no meio do teste de 48 horas termina as 48 horas, sem cartão.
    expect(copia).toMatch(/futebol_trial_ends_at/i);
    expect(copia).toMatch(/'state'\s*,\s*'expired'/);
  });

  it('mantém days_left e hours_left no contrato', () => {
    expect(copia).toMatch(/'days_left'/);
    expect(copia).toMatch(/'hours_left'/);
  });

  it('segue rodando como dono do banco, com search_path travado', () => {
    expect(copia).toMatch(/security definer/i);
    expect(copia).toMatch(/set search_path to ''/i);
  });
});

describe('o que a 173 não toca', () => {
  it('não redefine o portão', () => {
    // Quem está em `trialing` já é `premium` pelo webhook: o portão não muda.
    expect(MIGRATION).not.toMatch(/function public\.futebol_acesso_vigente/i);
    expect(MIGRATION).not.toMatch(/function public\.futebol_acesso_do_chamador/i);
  });

  it('não apaga a duração, que o sócio ainda usa na ficha', () => {
    expect(MIGRATION).not.toMatch(/drop function/i);
  });
});
