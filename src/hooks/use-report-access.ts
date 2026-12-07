import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/integrations/supabase/client';

const QUERY_KEY = ['report_access'] as const;

export interface ReportAccessData {
  analytics_subscription_status: string | null;
  betinho_subscription_status: string | null;
  has_report_access: boolean | null;
}

export type AcessoAoRelatorio = { hasAccess: boolean; reason: 'premium' | 'manual' | null };

/**
 * Quem pode baixar o relatório.
 *
 * Até o #580 havia um terceiro caminho: quem se cadastrou nos últimos 7 dias
 * entrava, sem cartão. Era um teste grátis sem cartão, e a regra de 05/12/2026
 * (#573) trocou todo teste sem cartão pelo de 3 dias no Stripe. Quem está nesse
 * teste já chega aqui como `premium` pelo webhook (`trialing` libera), então o
 * caminho pelo cadastro só sobraria como porta lateral.
 */
export function acessoAoRelatorio(data: ReportAccessData): AcessoAoRelatorio {
  if (data.has_report_access) {
    return { hasAccess: true, reason: 'manual' };
  }
  if (data.analytics_subscription_status === 'premium' || data.betinho_subscription_status === 'premium') {
    return { hasAccess: true, reason: 'premium' };
  }
  return { hasAccess: false, reason: null };
}

async function fetchReportAccess(userId: string): Promise<AcessoAoRelatorio> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('users')
    .select('analytics_subscription_status, betinho_subscription_status, has_report_access')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Error fetching report access:', error);
    return { hasAccess: false, reason: null };
  }

  return acessoAoRelatorio(data as ReportAccessData);
}

export function useReportAccess() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: [...QUERY_KEY, user?.id ?? ''],
    queryFn: () => fetchReportAccess(user!.id),
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  return {
    hasAccess: query.data?.hasAccess ?? false,
    reason: query.data?.reason ?? null,
    isLoading: query.isLoading,
  };
}
