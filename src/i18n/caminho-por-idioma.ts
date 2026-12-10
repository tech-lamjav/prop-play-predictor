import publicRoutes from '@/seo/public-routes.json';
import { ehIdioma, type Idioma } from './idiomas';

// ============================================================================
// caminho-por-idioma.ts — o ponto único que põe e tira o /es (#633)
// ============================================================================
// As páginas PÚBLICAS têm duas URLs, uma por idioma: `/futebol` em português e
// `/es/futebol` em espanhol. A URL manda no idioma. As telas internas (login,
// painel, checkout, CRM) seguem com uma URL só e o idioma decidido como antes.
//
// Tudo aqui é PURO: não lê armazenamento, `navigator` nem `window`. Quem tem
// esses efeitos passa os valores (ver `init.ts` e `historico-por-idioma.ts`).
// É o que deixa testar a regra sem navegador.
// ============================================================================

/** O prefixo do espanhol. O português, idioma padrão, não tem prefixo. */
export const PREFIXO_DO_ESPANHOL = '/es';

/**
 * As páginas públicas de caminho fixo: a tabela de rotas do SEO (a mesma que
 * gera o <head> servido e o sitemap) mais a lista de campeonatos, que é
 * pública mas não está no sitemap.
 */
const PUBLICAS_FIXAS = new Set<string>([
  ...publicRoutes.map((r) => r.path),
  '/futebol/campeonatos',
]);

/** As páginas públicas de futebol com parâmetro: campeonato, time e jogo. */
const PUBLICAS_COM_PARAMETRO = [
  /^\/futebol\/campeonato\/[^/]+$/,
  /^\/futebol\/time\/[^/]+$/,
  /^\/futebol\/jogo\/[^/]+$/,
];

/** Separa `"/a?b#c"` em caminho e o resto (query string e âncora, intactos). */
function separar(endereco: string): { caminho: string; resto: string } {
  const corte = endereco.search(/[?#]/);
  if (corte === -1) return { caminho: endereco, resto: '' };
  return { caminho: endereco.slice(0, corte), resto: endereco.slice(corte) };
}

/** `/futebol/` e `/futebol` são a mesma página; a raiz continua `/`. */
function semBarraFinal(caminho: string): string {
  return caminho.length > 1 ? caminho.replace(/\/+$/, '') || '/' : caminho;
}

/** Se o caminho (sem prefixo de idioma) é de uma página pública. */
export function ehCaminhoPublico(caminho: string): boolean {
  const limpo = semBarraFinal(separar(caminho).caminho);
  return PUBLICAS_FIXAS.has(limpo) || PUBLICAS_COM_PARAMETRO.some((p) => p.test(limpo));
}

/**
 * O inverso de `caminhoNoIdioma`: tira o prefixo e diz em que idioma a URL
 * está. Sem prefixo, o idioma é `null` — a URL não disse nada.
 *
 * Tira o prefixo de QUALQUER caminho, público ou não; quem decide se `/es/auth`
 * existe é o chamador (não existe: telas internas não têm prefixo).
 */
export function separarIdiomaDoCaminho(endereco: string): {
  idioma: Idioma | null;
  caminho: string;
} {
  const { caminho, resto } = separar(endereco);
  if (caminho === PREFIXO_DO_ESPANHOL || caminho === `${PREFIXO_DO_ESPANHOL}/`) {
    return { idioma: 'es', caminho: `/${resto}` };
  }
  if (caminho.startsWith(`${PREFIXO_DO_ESPANHOL}/`)) {
    return { idioma: 'es', caminho: caminho.slice(PREFIXO_DO_ESPANHOL.length) + resto };
  }
  return { idioma: null, caminho: endereco };
}

/**
 * O caminho de uma página no idioma dado. É POR AQUI que passam os links e as
 * navegações das páginas públicas.
 *
 * - Página pública em espanhol ganha `/es`; em português, fica sem prefixo.
 * - Tela interna nunca ganha prefixo, em idioma nenhum.
 * - Query string (utm, ref) e âncora atravessam intactas.
 * - Endereço externo, relativo ou `mailto:` volta como veio.
 */
export function caminhoNoIdioma(endereco: string, idioma: Idioma): string {
  if (!endereco.startsWith('/') || endereco.startsWith('//')) return endereco;
  const semPrefixo = separarIdiomaDoCaminho(endereco);
  // `/es/auth` não é página: devolver como veio deixa o 404 responder.
  if (semPrefixo.idioma && !ehCaminhoPublico(semPrefixo.caminho)) return endereco;
  const base = semPrefixo.caminho;
  if (idioma !== 'es' || !ehCaminhoPublico(base)) return base;
  const { caminho, resto } = separar(base);
  return caminho === '/' ? `${PREFIXO_DO_ESPANHOL}${resto}` : `${PREFIXO_DO_ESPANHOL}${caminho}${resto}`;
}

/**
 * Quem chega numa URL pública SEM prefixo deve ir para a versão em espanhol?
 *
 * - A escolha guardada manda: `es` vai, `pt` fica.
 * - Sem escolha, só vai quem tem o espanhol como PRIMEIRO idioma do navegador.
 *   Navegador em inglês nunca é redirecionado, mesmo com espanhol na lista: é
 *   o caso do robô do Google, e cada URL precisa ser lida no seu idioma.
 */
export function querEspanhol(
  guardado: string | null | undefined,
  doNavegador: readonly string[] | undefined,
): boolean {
  const escolhido = guardado?.toLowerCase();
  if (ehIdioma(escolhido)) return escolhido === 'es';
  const primeiro = doNavegador?.[0]?.toLowerCase().split('-')[0];
  return primeiro === 'es';
}

export type DecisaoDaUrl = {
  /** O idioma que a URL impõe; `null` em tela interna (a URL não decide). */
  idioma: Idioma | null;
  /** Para onde substituir o endereço no histórico; `null` quando fica. */
  destino: string | null;
};

/**
 * Dado o endereço atual, a escolha guardada e o navegador: a página fica ou vai
 * para `/es`, e em que idioma ela abre.
 */
export function decidirPelaUrl(
  endereco: string,
  guardado: string | null | undefined,
  doNavegador: readonly string[] | undefined,
): DecisaoDaUrl {
  const { idioma, caminho } = separarIdiomaDoCaminho(endereco);
  if (!ehCaminhoPublico(caminho)) return { idioma: null, destino: null };
  if (idioma === 'es') return { idioma: 'es', destino: null };
  if (querEspanhol(guardado, doNavegador)) {
    return { idioma: 'es', destino: caminhoNoIdioma(endereco, 'es') };
  }
  return { idioma: 'pt', destino: null };
}
