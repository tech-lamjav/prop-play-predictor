import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/integrations/supabase/client';

/** Os números da faixa da LP, contados no mart na hora (migration 176, #600). */
export interface NumerosDaLp {
  jogos: number;
  campeonatos: number;
  oportunidades: number;
}

/** Aceita só o formato esperado: número inválido não vai para a página. */
export function lerNumerosDaLp(bruto: unknown): NumerosDaLp | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const r = bruto as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
  const jogos = n(r.jogos);
  const campeonatos = n(r.campeonatos);
  const oportunidades = n(r.oportunidades);
  return jogos && campeonatos && oportunidades ? { jogos, campeonatos, oportunidades } : null;
}

/**
 * Sem resposta válida, `data` fica nulo e a faixa NÃO aparece: melhor nenhum
 * número do que um número velho ou inventado na página de venda.
 */
export function useNumerosDaLp() {
  return useQuery<NumerosDaLp | null>({
    queryKey: ['lp', 'numeros'],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (createClient() as any).rpc('get_lp_numeros');
      if (error) throw error;
      return lerNumerosDaLp(data);
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
