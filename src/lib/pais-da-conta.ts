import { paisPorCodigo } from '@/config/paises';
import { paisDoFuso } from '@/config/pais-do-fuso';

/**
 * O país da conta para quem entrou sem dizer (#591).
 *
 * O checkout decide a moeda pelo `country` do metadado da conta: Colômbia paga
 * em peso, com IVA; o resto, em real. O cadastro por e-mail grava esse campo,
 * mas o cadastro com Google não passava por ele, e a conta nascia sem país. Um
 * colombiano que entrava pelo Google via o preço em peso na tela (a moeda da
 * tela cai no fuso do navegador) e era cobrado em real no checkout.
 *
 * Ordem de quem manda:
 *
 *   1. o país que a conta já tem — NUNCA é sobrescrito: quem declarou, declarou;
 *   2. o país escolhido no seletor da tela de entrar, guardado antes de sair
 *      para o Google;
 *   3. o palpite pelo fuso do navegador — o mesmo que a tela usa para a moeda,
 *      e é isso que importa: tela e cobrança não podem discordar.
 *
 * Devolve o país a GRAVAR, ou nulo quando não há nada a gravar.
 */
export function paisParaGravar(
  paisDaConta: unknown,
  paisEscolhido: string | null | undefined,
  palpite: string = paisDoFuso(),
): string | null {
  if (typeof paisDaConta === 'string' && paisDaConta.trim() !== '') return null;
  const escolhido = (paisEscolhido ?? '').trim().toUpperCase();
  if (escolhido && paisPorCodigo(escolhido)) return escolhido;
  const chute = (palpite ?? '').trim().toUpperCase();
  return chute && paisPorCodigo(chute) ? chute : null;
}

type ClienteDeAuth = {
  auth: {
    getUser: () => Promise<{ data: { user: { user_metadata?: Record<string, unknown> } | null } }>;
    updateUser: (attrs: { data: Record<string, unknown> }) => Promise<{ error: unknown }>;
  };
};

/**
 * Grava o país na conta logada se ela ainda não tiver um.
 *
 * Nunca derruba quem chama: sem país gravado, o checkout cobra em real, que é
 * o comportamento de antes. Falhar aqui não pode impedir o login nem a compra.
 */
export async function garantirPaisDaConta(
  supabase: ClienteDeAuth,
  paisEscolhido?: string | null,
): Promise<void> {
  try {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;
    if (!user) return;
    const pais = paisParaGravar(user.user_metadata?.country, paisEscolhido);
    if (!pais) return;
    const { error } = await supabase.auth.updateUser({ data: { country: pais } });
    if (error) console.error('Não gravei o país da conta:', error);
  } catch (err) {
    console.error('Não gravei o país da conta:', err);
  }
}
