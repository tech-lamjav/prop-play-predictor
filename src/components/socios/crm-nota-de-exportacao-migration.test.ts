import { describe, expect, it } from 'vitest';
import { comando, lerMigration } from './crm-migration-de-teste';

// ============================================================================
// A nota de exportação mora no pagamento (#570)
// ============================================================================
// O risco que estes guardas cobrem: duas notas para a mesma cobrança, nota em
// pagamento em real, e uma função de sócio que qualquer um consiga chamar.
// ============================================================================

const MIGRATION = lerMigration('20261203130000_170_nota_de_exportacao.sql');
const REGISTRAR = comando(
  MIGRATION,
  /create or replace function public\.crm_registrar_nota_de_exportacao/,
  '$function$;',
);

describe('a nota de exportação', () => {
  it('número e dia andam juntos', () => {
    expect(MIGRATION).toMatch(/check \(\(nota_numero is null\) = \(nota_emitida_em is null\)\)/);
  });

  it('pagamento em real não leva nota de exportação', () => {
    expect(MIGRATION).toMatch(/check \(nota_numero is null or moeda <> 'BRL'\)/);
  });

  it('a função existe e só sócio a usa', () => {
    expect(REGISTRAR).not.toBeNull();
    expect(REGISTRAR).toMatch(/if not public\.eh_socio\(\) then/);
  });

  it('⚠️ não registra por cima de uma nota que já existe', () => {
    expect(REGISTRAR).toMatch(/if v_numero_atual is not null then\s+raise exception/);
  });

  it('é definidora com caminho de busca vazio, e fechada para anônimo', () => {
    expect(REGISTRAR).toMatch(/security definer/);
    expect(REGISTRAR).toMatch(/set search_path to ''/);
    expect(MIGRATION).toMatch(
      /revoke execute on function public\.crm_registrar_nota_de_exportacao\(uuid, text, date\) from public, anon, authenticated/,
    );
  });
});
