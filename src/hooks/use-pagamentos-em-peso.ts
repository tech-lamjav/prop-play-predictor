import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/integrations/supabase/client';
import type { PagamentoEmPeso } from '@/components/socios/crm-colombia';

export type EstadoDosPagamentosEmPeso =
  | { tipo: 'carregando' }
  | { tipo: 'erro' }
  | { tipo: 'pronto'; pagamentos: PagamentoEmPeso[] };

/**
 * O dia de Brasília de um instante. O estorno é guardado com hora, em UTC; o
 * resto do registro (o dia do pagamento) já é o dia de Brasília, e o bimestre
 * precisa comparar os dois na mesma régua. Brasília é UTC−3 o ano inteiro.
 */
function diaEmBrasilia(instante: string): string {
  return new Date(new Date(instante).getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

interface LinhaDoBanco {
  id: string;
  user_id: string;
  pago_em: string;
  valor: number | string;
  valor_original: number | string;
  iva_original: number | string;
  estornado_em: string | null;
  stripe_invoice_id: string | null;
  nota_numero: string | null;
  nota_emitida_em: string | null;
}

const CHAVE = ['socios', 'pagamentos', 'em-peso'] as const;

/**
 * Os pagamentos das vendas na Colômbia, para a seção Colômbia do painel.
 *
 * ⚠️ O cliente entra sem tipo pelo mesmo motivo de `use-pagamentos.ts`: as
 * colunas de moeda nascem na migration 169, e o arquivo de tipos gerado ainda
 * não as conhece. Filtrar por um campo que o esquema declarado não tem faz o
 * tipo do cliente entrar em recursão.
 *
 * Só sócio lê: a política de linha de `crm_pagamento` já restringe.
 */
export function usePagamentosEmPeso(): EstadoDosPagamentosEmPeso {
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<PagamentoEmPeso[]> => {
      const cliente = createClient() as unknown as {
        from: (tabela: string) => {
          select: (colunas: string) => {
            eq: (
              campo: string,
              valor: string,
            ) => {
              order: (
                campo: string,
                opcoes: { ascending: boolean },
              ) => Promise<{ data: unknown; error: unknown }>;
            };
          };
        };
      };
      const { data, error } = await cliente
        .from('crm_pagamento')
        .select(
          'id, user_id, pago_em, valor, valor_original, iva_original, estornado_em, stripe_invoice_id, nota_numero, nota_emitida_em',
        )
        .eq('moeda', 'COP')
        .order('pago_em', { ascending: false });
      if (error) throw error;
      return ((data ?? []) as LinhaDoBanco[]).map((l) => ({
        id: l.id,
        userId: l.user_id,
        pagoEm: l.pago_em,
        valorOriginal: Number(l.valor_original),
        ivaOriginal: Number(l.iva_original),
        valorEmReais: Number(l.valor),
        estornadoEm: l.estornado_em ? diaEmBrasilia(l.estornado_em) : null,
        stripeInvoiceId: l.stripe_invoice_id,
        notaNumero: l.nota_numero,
        notaEmitidaEm: l.nota_emitida_em,
      }));
    },
    staleTime: 60 * 1000,
  });

  if (consulta.isError) return { tipo: 'erro' };
  if (!consulta.data) return { tipo: 'carregando' };
  return { tipo: 'pronto', pagamentos: consulta.data };
}

/**
 * Registra a NFS-e de exportação que um sócio emitiu no portal (#570).
 *
 * A função do banco recusa registrar de novo, e recusa pagamento em real: a
 * regra mora lá, e não aqui, para valer também para quem chamar de outro lugar.
 */
export function useRegistrarNota() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (nota: { pagamentoId: string; numero: string; emitidaEm: string }) => {
      // Chamado no próprio cliente, e não solto: o método do banco usa `this`.
      // O cast existe porque a função nasce na migration 170, e o arquivo de
      // tipos gerado ainda não a conhece.
      const banco = createClient() as unknown as {
        rpc: (nome: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
      };
      const { error } = await banco.rpc('crm_registrar_nota_de_exportacao', {
        p_pagamento_id: nota.pagamentoId,
        p_numero: nota.numero,
        p_emitida_em: nota.emitidaEm,
      });
      if (error) throw error;
    },
    onSuccess: () => cliente.invalidateQueries({ queryKey: CHAVE }),
  });
}
