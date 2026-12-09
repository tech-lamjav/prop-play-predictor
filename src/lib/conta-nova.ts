/**
 * A conta que acabou de voltar do Google nasceu AGORA? (#608)
 *
 * O AuthCallback decidia pela ausência da linha em `public.users`. Desde a
 * migration 164 essa linha nasce por gatilho junto com a conta — antes de o
 * navegador voltar do Google —, e o sinal passou a dizer "conta antiga" para
 * todo mundo. Consequência: cadastro pelo Google sem `CompleteRegistration` no
 * pixel, `signed_in` no lugar de `signed_up`, sem nome e sem indicação gravados.
 *
 * O sinal que sobrevive ao gatilho vem da própria conta: no primeiro login, o
 * Supabase carimba `last_sign_in_at` segundos depois de `created_at`. Num
 * login seguinte, `last_sign_in_at` anda e `created_at` fica.
 *
 * Conta de e-mail e senha vinculada depois ao Google mantém o `created_at`
 * antigo — e não é conta nova, como deve ser.
 */
export const JANELA_DO_PRIMEIRO_LOGIN_MS = 60_000;

export function ehContaNova(conta: {
  created_at?: string | null;
  last_sign_in_at?: string | null;
}): boolean {
  const nasceu = Date.parse(conta.created_at ?? '');
  if (Number.isNaN(nasceu)) return false;
  const entrou = Date.parse(conta.last_sign_in_at ?? '');
  // Sem carimbo de login, a conta nunca tinha entrado: é esta a primeira vez.
  if (Number.isNaN(entrou)) return true;
  return entrou - nasceu < JANELA_DO_PRIMEIRO_LOGIN_MS;
}
