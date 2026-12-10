// ============================================================================
// shared/link-no-idioma.ts — o link da mensagem abre o site no idioma dela
// ============================================================================
// #624. Uma mensagem em espanhol que abre uma página em português quebra a
// conversa no meio. O site lê `?idioma=` na primeira pintura (ver
// `src/i18n/idioma-inicial.ts`) como SUGESTÃO: vale onde o aparelho não tem
// escolha guardada, e não grava nada.
//
// O idioma padrão não vai no link, de propósito: os links em português ficam
// exatamente como eram, e o site sem o parâmetro já abre como sempre abriu.
//
// ⚠️ Aplicar ANTES de passar pelo `trackedUrl`: o destino é assinado, e o
// parâmetro precisa estar dentro do que a assinatura cobre.
// ============================================================================

import { IDIOMA_PADRAO, type Idioma } from "./contexto-da-pessoa.ts";

export function noIdioma(url: string, idioma: Idioma): string {
  if (idioma === IDIOMA_PADRAO) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("idioma", idioma);
    return u.toString();
  } catch {
    // URL relativa ou malformada: o link continua funcionando sem o idioma.
    return url;
  }
}
