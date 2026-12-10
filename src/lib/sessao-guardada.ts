/**
 * O navegador guarda uma sessão do Supabase? Leitura SÍNCRONA do localStorage,
 * para decidir a primeira pintura sem esperar o `getSession` (que é assíncrono).
 *
 * Não valida nada: token vencido também conta. Serve só para responder "esta
 * visita PODE estar logada?". Quem não tem a chave com certeza está deslogado.
 *
 * A mesma regra está escrita, em JavaScript puro, no véu que o build injeta nas
 * páginas pré-renderizadas (scripts/pre-render.mjs, #638).
 */
export const CHAVE_DE_SESSAO = /^sb-.+-auth-token$/;

export function temSessaoGuardada(armazenamento?: Storage): boolean {
  try {
    const s = armazenamento ?? window.localStorage;
    for (let i = 0; i < s.length; i++) {
      const chave = s.key(i);
      if (chave && CHAVE_DE_SESSAO.test(chave)) return true;
    }
  } catch {
    // localStorage bloqueado (modo privado de alguns navegadores): sem sessão.
  }
  return false;
}
