import { useTranslation } from 'react-i18next';
import { caminhoNoIdioma } from './caminho-por-idioma';
import { idiomaDasRotas } from './init';

/**
 * O caminho de uma página no idioma ativo, para quem NÃO passa pelo roteador:
 * `<a href>` cru, link aberto em aba nova, `window.location`.
 *
 * `<Link>` e `navigate` não precisam disto — o histórico do site já põe o
 * prefixo (ver historico-por-idioma.ts). A assinatura do i18next faz o link
 * repintar quando o idioma troca.
 */
export function useCaminhoNoIdioma(): (caminho: string) => string {
  useTranslation();
  return (caminho) => caminhoNoIdioma(caminho, idiomaDasRotas());
}
