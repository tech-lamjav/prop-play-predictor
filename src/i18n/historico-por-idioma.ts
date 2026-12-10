import { createPath, type History, type Location, type To } from '@remix-run/router';
import {
  caminhoNoIdioma,
  ehCaminhoPublico,
  separarIdiomaDoCaminho,
  type DecisaoDaUrl,
} from './caminho-por-idioma';
import type { Idioma } from './idiomas';

// ============================================================================
// historico-por-idioma.ts — o roteador não enxerga o /es (#633)
// ============================================================================
// O histórico do navegador é embrulhado para que o prefixo de idioma viva SÓ
// na barra de endereço:
//
// - Para dentro, `/es/futebol` chega ao roteador como `/futebol`. As rotas não
//   são duplicadas, e toda tela que olha o caminho (porteiro, pesquisa de
//   perfil, menu ativo, variante do Betinho) continua vendo o mesmo de antes.
// - Para fora, todo `<Link>` e todo `navigate` passam por `caminhoNoIdioma`, o
//   ponto único que põe o `/es` nas páginas públicas e nunca nas internas.
//
// E a cada mudança de endereço (inclusive o voltar do navegador), a URL de uma
// página pública reimpõe o idioma: `/es/...` abre em espanhol; uma URL sem
// prefixo de quem resolve para espanhol é substituída pela versão `/es`.
// ============================================================================

export type RegrasDoIdioma = {
  /** O idioma em que as URLs públicas são montadas agora. */
  idioma: () => Idioma;
  /** O que a URL impõe (ver `decidirPelaUrl`). */
  decidir: (endereco: string) => DecisaoDaUrl;
  /** Aplica o idioma imposto pela URL de uma página pública. */
  aplicar: (idioma: Idioma) => void;
};

/** O endereço como o roteador o vê: sem o prefixo, quando a página é pública. */
export function enderecoParaOApp<L extends Pick<Location, 'pathname'>>(local: L): L {
  const { idioma, caminho } = separarIdiomaDoCaminho(local.pathname);
  if (idioma && ehCaminhoPublico(caminho)) return { ...local, pathname: caminho };
  return local;
}

export function criarHistoricoPorIdioma(base: History, regras: RegrasDoIdioma): History {
  const paraUrl = (destino: To): string =>
    caminhoNoIdioma(typeof destino === 'string' ? destino : createPath(destino), regras.idioma());

  return {
    get action() {
      return base.action;
    },
    get location() {
      return enderecoParaOApp(base.location);
    },
    createHref: (destino) => base.createHref(paraUrl(destino)),
    createURL: (destino) => base.createURL(paraUrl(destino)),
    encodeLocation: (destino) => base.encodeLocation(destino),
    push: (destino, estado) => base.push(paraUrl(destino), estado),
    replace: (destino, estado) => base.replace(paraUrl(destino), estado),
    go: (passos) => base.go(passos),
    listen: (ouvinte) =>
      base.listen((mudanca) => {
        const decisao = regras.decidir(createPath(mudanca.location));
        if (decisao.idioma) regras.aplicar(decisao.idioma);
        if (decisao.destino) {
          // A substituição avisa o ouvinte de novo, já com o endereço certo;
          // repassar este aqui faria o roteador pintar a URL que está saindo.
          base.replace(decisao.destino, mudanca.location.state);
          return;
        }
        ouvinte({ ...mudanca, location: enderecoParaOApp(mudanca.location) });
      }),
  };
}
