import { describe, expect, it } from 'vitest';
import { comando, lerMigration } from './crm-migration-de-teste';

// ============================================================================
// A emissão automática da nota (#566)
// ============================================================================
// O risco que estes guardas cobrem: duas notas para a mesma cobrança (o envio
// deu certo, a máquina caiu antes de gravar, e o script mandou de novo), e uma
// função do script que um usuário logado consiga chamar.
// ============================================================================

const MIGRATION = lerMigration('20261205120000_171_emissao_automatica_da_nota.sql');
const RESERVAR = comando(MIGRATION, /create or replace function public\.crm_reservar_dps/, '$function$;');
const REGISTRAR = comando(MIGRATION, /create or replace function public\.crm_registrar_nota_emitida/, '$function$;');

describe('a reserva da DPS', () => {
  it('⚠️ devolve o número já reservado, e só sorteia um novo quando não há', () => {
    expect(RESERVAR).toMatch(/if v_dps is null then\s+v_dps := nextval\('public\.crm_nota_dps_seq'\)/);
  });

  it('dois pagamentos nunca dividem uma DPS', () => {
    expect(MIGRATION).toMatch(/create unique index if not exists idx_crm_pagamento_nota_dps\s+on public\.crm_pagamento \(nota_dps\)/);
  });

  it('não reserva para pagamento em real nem para cobrança que já tem nota', () => {
    expect(RESERVAR).toMatch(/if v_moeda = 'BRL' then\s+raise exception/);
    expect(RESERVAR).toMatch(/if v_numero is not null then\s+raise exception/);
  });
});

describe('o registro da nota emitida', () => {
  it('não grava por cima de uma nota que já existe', () => {
    expect(REGISTRAR).toMatch(/if v_numero_atual is not null then\s+raise exception/);
  });

  it('a chave de acesso tem 50 dígitos', () => {
    expect(REGISTRAR).toMatch(/p_chave !~ '\^\[0-9\]\{50\}\$'/);
  });

  it('chave sem número de nota não existe', () => {
    expect(MIGRATION).toMatch(/check \(nota_chave is null or nota_numero is not null\)/);
  });
});

describe('quem chama', () => {
  it('⚠️ só a chave de serviço: nem anônimo, nem usuário logado', () => {
    for (const assinatura of ['crm_reservar_dps\\(uuid\\)', 'crm_registrar_nota_emitida\\(uuid, text, text, date\\)']) {
      expect(MIGRATION).toMatch(
        new RegExp(`revoke execute on function public\\.${assinatura} from public, anon, authenticated`),
      );
      expect(MIGRATION).toMatch(new RegExp(`grant execute on function public\\.${assinatura} to service_role`));
    }
  });

  it('são definidoras com caminho de busca vazio', () => {
    for (const f of [RESERVAR, REGISTRAR]) {
      expect(f).toMatch(/security definer/);
      expect(f).toMatch(/set search_path to ''/);
    }
  });
});
