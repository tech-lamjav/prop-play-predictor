// ============================================================================
// shared/mensagens — o que o Betinho diz, em cada idioma
// ============================================================================
// Spec na issue #620. Catálogo PRÓPRIO do bot, separado do catálogo do site
// (`src/i18n/locales`): a voz é outra (régua no MAPA_MENSAGENS_BOT.md) e o
// formato também — as mensagens têm interpolação, plural e marcação do
// Telegram, e por isso são código tipado, e não JSON.
//
// ── COMO A COMPLETUDE É GARANTIDA ───────────────────────────────────────────
// O catálogo em português é a referência e define o tipo `Catalogo`. Cada área
// em espanhol é declarada com o tipo da área em português, então uma mensagem
// nova sem tradução NÃO COMPILA — e o `deno test`, que checa tipos, para no CI
// em vez de mandar `undefined` para o celular de quem paga.
//
// ── COMO ACRESCENTAR ────────────────────────────────────────────────────────
// Mensagem nova: escreva em `pt/<area>.ts`, depois em `es/<area>.ts`.
// Área nova: um arquivo em cada pasta e uma linha em cada `index.ts`.
// Idioma novo: uma pasta, uma linha em `IDIOMAS` (contexto-da-pessoa.ts) e uma
// linha em `CATALOGOS` abaixo. O espanhol passa pela guarda contra voseo
// (`src/i18n/sem-voseo.test.ts`), que lê esta pasta.
// ============================================================================

import type { Idioma } from "../contexto-da-pessoa.ts";
import { pt } from "./pt/index.ts";
import { es } from "./es/index.ts";

export type Catalogo = typeof pt;

const CATALOGOS: Record<Idioma, Catalogo> = { pt, es };

/** O catálogo de um idioma. Idioma desconhecido recebe o de referência. */
export function mensagens(idioma: Idioma | null | undefined): Catalogo {
  return (idioma && CATALOGOS[idioma]) || pt;
}
