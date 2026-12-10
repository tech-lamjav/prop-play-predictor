// ============================================================================
// O <head> das páginas de campeonato, time e jogo (#639)
// ============================================================================
// Essas páginas não estão na tabela de rotas (src/seo/public-routes.json): o
// caminho tem parâmetro, e o texto depende do dado — o nome da liga, do time,
// dos dois lados do jogo. Até aqui elas herdavam o <head> da raiz, com título e
// descrição iguais aos da home e sem canonical, então para a busca eram todas a
// mesma página.
//
// Estas funções montam título, descrição e caminho canônico a partir dos dados
// já carregados na tela. São puras e recebem o `t` do catálogo `futebol`: o
// texto vive no catálogo (pt e es), e a página só passa o resultado ao <Seo>.
//
// O canonical não leva a query string de navegação (temporada, aba, saída
// clicada): é a mesma página vista de outro jeito, e o Google deve juntar
// tudo numa URL só. A exceção é a competição na página do time, que muda o
// conteúdo inteiro (Brasileirão e Libertadores são outra tabela).
// ============================================================================

/** O `t` do catálogo `futebol`, reduzido ao que estas funções usam. */
export type TraduzirSeo = (chave: string, valores?: Record<string, unknown>) => string;

export type HeadDaPagina = { title: string; description: string; path: string };

/** A competição que a página do time assume quando o link não diz qual. */
export const COMPETICAO_PADRAO_DO_TIME = 'brasileirao';

export function headDoCampeonato(
  t: TraduzirSeo,
  dados: { slug: string; liga: string; temporada?: number | null },
): HeadDaPagina {
  return {
    title: t('seo.campeonato.titulo', { liga: dados.liga }),
    // Sem temporada (lista de temporadas ainda carregando), a descrição sai sem
    // o ano em vez de afirmar um que talvez não seja o da página.
    description: t('seo.campeonato.descricao', {
      liga: dados.liga,
      temporada: dados.temporada ?? '',
    }).replace(/\s+:/, ':'),
    path: `/futebol/campeonato/${encodeURIComponent(dados.slug)}`,
  };
}

export function headDoTime(
  t: TraduzirSeo,
  dados: { teamId: number | string; time?: string | null; liga: string; competicao: string },
): HeadDaPagina {
  const base = `/futebol/time/${encodeURIComponent(String(dados.teamId))}`;
  const path =
    dados.competicao && dados.competicao !== COMPETICAO_PADRAO_DO_TIME
      ? `${base}?c=${encodeURIComponent(dados.competicao)}`
      : base;
  if (!dados.time) {
    return {
      title: t('seo.time.tituloSemNome'),
      description: t('seo.time.descricaoSemNome'),
      path,
    };
  }
  return {
    title: t('seo.time.titulo', { time: dados.time }),
    description: t('seo.time.descricao', { time: dados.time, liga: dados.liga }),
    path,
  };
}

export function headDoJogo(
  t: TraduzirSeo,
  dados: {
    fixtureId: number | string;
    mandante?: string | null;
    visitante?: string | null;
    liga: string;
    data: string;
  },
): HeadDaPagina {
  const path = `/futebol/jogo/${encodeURIComponent(String(dados.fixtureId))}`;
  if (!dados.mandante || !dados.visitante) {
    return {
      title: t('seo.jogo.tituloSemNome'),
      description: t('seo.jogo.descricaoSemNome'),
      path,
    };
  }
  return {
    title: t('seo.jogo.titulo', {
      mandante: dados.mandante,
      visitante: dados.visitante,
      liga: dados.liga,
    }),
    description: t('seo.jogo.descricao', {
      mandante: dados.mandante,
      visitante: dados.visitante,
      liga: dados.liga,
      data: dados.data,
    }),
    path,
  };
}
