/**
 * O aceite dos Termos de Uso e da Política de Privacidade (#604).
 *
 * O documento jurídico diz que a pessoa aceita os termos "por meio do clique
 * em 'Aceito' no momento do cadastro". Até aqui esse clique não existia: havia
 * só uma frase solta embaixo do formulário, e nada ficava gravado. Sem registro
 * não há como mostrar QUANDO alguém aceitou nem QUAL texto valia.
 *
 * O aceite mora nos metadados da conta, como o `country` (#591): a tabela
 * `users` não tem coluna para ele, e criar uma é migration — que nesta casa
 * aplica sozinha no merge. Quando a coluna existir, é daqui que o valor sai.
 *
 *   terms_accepted_at — instante do aceite, em ISO
 *   terms_version     — a versão aceita, ver VERSAO_DOS_TERMOS
 */

/**
 * A versão vigente dos termos: a data da "última atualização" do documento.
 *
 * ⚠️ É A MESMA DATA QUE A PÁGINA DE TERMOS MOSTRA, e a página lê daqui. Mudou
 * o texto jurídico, muda esta data — e quem aceitou a anterior fica registrado
 * com a versão anterior.
 */
export const VERSAO_DOS_TERMOS = '2026-03-23';

/**
 * A partir de quando uma conta nova precisa ter aceite gravado.
 *
 * Contas criadas ANTES disso estão dispensadas: este ciclo não pede aceite a
 * quem já era cliente (fora do escopo da #604). Contas criadas entre esta data
 * e o deploy em produção sem aceite gravado verão a tela de aceite uma vez, na
 * próxima entrada com o Google — aceitável.
 */
export const INICIO_DO_ACEITE = '2026-12-09T00:00:00Z';

export type DadosDoAceite = { terms_accepted_at: string; terms_version: string };

/** O que vai para os metadados da conta no momento do aceite. */
export function dadosDoAceite(agora: Date = new Date()): DadosDoAceite {
  return { terms_accepted_at: agora.toISOString(), terms_version: VERSAO_DOS_TERMOS };
}

function temAceite(metadados: Record<string, unknown> | null | undefined): boolean {
  const quando = metadados?.terms_accepted_at;
  return typeof quando === 'string' && quando.trim() !== '' && !Number.isNaN(Date.parse(quando));
}

/**
 * A conta precisa passar pela tela de aceite?
 *
 * Só quando ela nasceu a partir de INICIO_DO_ACEITE **e** não tem aceite
 * gravado. Data de criação ilegível é tratada como conta antiga: na dúvida,
 * não se barra a entrada de ninguém.
 */
export function precisaAceitar(conta: {
  created_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): boolean {
  if (temAceite(conta.user_metadata)) return false;
  const nasceu = Date.parse(conta.created_at ?? '');
  if (Number.isNaN(nasceu)) return false;
  return nasceu >= Date.parse(INICIO_DO_ACEITE);
}

type ClienteDeAuth = {
  auth: {
    getUser: () => Promise<{ data: { user: { user_metadata?: Record<string, unknown> } | null } }>;
    updateUser: (attrs: { data: Record<string, unknown> }) => Promise<{ error: unknown }>;
  };
};

/**
 * Grava o aceite na conta logada. Devolve se a conta terminou COM aceite.
 *
 * Um aceite já gravado nunca é sobrescrito: o registro que vale é o primeiro.
 * Nunca lança — quem chama decide o que fazer com a falha (o AuthCallback
 * segue o login; a tela de aceite avisa e deixa tentar de novo).
 */
export async function gravarAceite(supabase: ClienteDeAuth, agora: Date = new Date()): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;
    if (!user) return false;
    if (temAceite(user.user_metadata)) return true;
    const { error } = await supabase.auth.updateUser({ data: dadosDoAceite(agora) });
    if (error) {
      console.error('Não gravei o aceite dos termos:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Não gravei o aceite dos termos:', err);
    return false;
  }
}
