import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { definirLocaleAtivo } from '@/utils/idioma-ativo';
import { carregarArea } from './carregar';
import { idiomaInicial } from './idioma-inicial';
import {
  IDIOMAS,
  IDIOMA_DE_REFERENCIA,
  LOCALE_DO_IDIOMA,
  ehIdioma,
  type Area,
  type Idioma,
} from './idiomas';

// ============================================================================
// init.ts — a inicialização, e é UMA só
// ============================================================================
// Antes disto, três telas importavam o i18next cada uma por conta própria e
// nenhuma delas usava (#534). A inicialização agora é global, acontece uma
// vez, na raiz, e todo o resto do produto só consome.
// ============================================================================

/**
 * Onde a escolha DESTE APARELHO fica guardada.
 *
 * O #532 guardou só no navegador, e por isso quem escolhia espanhol no
 * computador voltava em português no celular. Desde o #623 a escolha da pessoa
 * logada também vai para a conta (`users.idioma`), e é de lá que o Betinho lê.
 * A escolha do aparelho continua mandando NAQUELE aparelho; ver
 * `sincronizarIdiomaDaConta`.
 */
const CHAVE_GUARDADA = 'smartbetting.idioma';

/**
 * O idioma da conta da última pessoa logada neste navegador.
 *
 * Existe só para a PRIMEIRA PINTURA: a sessão e a conta chegam depois que a
 * página já desenhou, e sem esta lembrança quem trocou pelo `/idioma` no bot
 * veria o site piscar em português antes de virar espanhol a cada visita.
 * Sai junto com a sessão, no `signOut`.
 */
const CHAVE_DA_CONTA = 'smartbetting.idioma-da-conta';

export function lembrarIdiomaDaConta(idioma: string | null): void {
  try {
    if (ehIdioma(idioma)) localStorage.setItem(CHAVE_DA_CONTA, idioma);
    else localStorage.removeItem(CHAVE_DA_CONTA);
  } catch {
    /* sem armazenamento, a primeira pintura usa o navegador; a conta vem logo depois */
  }
}

function idiomaDaContaLembrado(): string | null {
  try {
    return localStorage.getItem(CHAVE_DA_CONTA);
  } catch {
    return null;
  }
}

/**
 * Quem quer saber quando a pessoa ESCOLHE um idioma — e só quando escolhe.
 *
 * `abrirNoIdioma` também troca a língua da tela, mas é sugestão da página e
 * não escolha da pessoa; por isso não avisa ninguém. Quem ouve é o
 * `useContextoDaConta`, que leva a escolha para a conta.
 */
const ouvintesDeEscolha = new Set<(idioma: Idioma) => void>();

export function aoEscolherIdioma(ouvinte: (idioma: Idioma) => void): () => void {
  ouvintesDeEscolha.add(ouvinte);
  return () => ouvintesDeEscolha.delete(ouvinte);
}

/**
 * Ler e escrever armazenamento pode LANÇAR — janela anônima, cookie
 * bloqueado, política de empresa. Nenhuma das duas pode derrubar a página:
 * sem armazenamento o produto ainda funciona, só esquece a escolha.
 */
export function idiomaGuardado(): string | null {
  try {
    return localStorage.getItem(CHAVE_GUARDADA);
  } catch {
    return null;
  }
}

function guardarIdioma(idioma: Idioma): void {
  try {
    localStorage.setItem(CHAVE_GUARDADA, idioma);
  } catch {
    /* sem armazenamento, a escolha vale só nesta aba */
  }
}

/**
 * O atributo de idioma do documento.
 *
 * ⚠️ Não é enfeite: é critério de acessibilidade de NÍVEL A (WCAG 3.1.1). É o
 * que faz leitor de tela trocar a pronúncia. Antes disto o esqueleto da página
 * dizia `pt-BR` fixo, e diria isso mesmo com a tela inteira em espanhol.
 */
function aplicarIdiomaNoDocumento(idioma: Idioma): void {
  document.documentElement.lang = LOCALE_DO_IDIOMA[idioma];
}

/**
 * O que o idioma ativo arrasta junto, além do texto.
 *
 * A formatação de número passa a seguir o idioma. O DINHEIRO não entra aqui, e
 * é decisão e não esquecimento: ver `definirLocaleAtivo` em `formato.ts`.
 */
function aplicarEfeitos(idioma: Idioma): void {
  aplicarIdiomaNoDocumento(idioma);
  definirLocaleAtivo(LOCALE_DO_IDIOMA[idioma]);
}

/**
 * O carregador de texto, na forma que o i18next espera.
 *
 * Ele delega para `carregarArea`, que é a MESMA função que a guarda de
 * paridade exercita. Um segundo caminho de carregamento aqui seria uma
 * segunda chance de divergir em silêncio.
 */
const carregadorDeTexto = {
  type: 'backend' as const,
  init: () => {},
  read(
    idioma: string,
    area: string,
    pronto: (erro: unknown, dados?: Record<string, unknown> | false) => void,
  ) {
    if (!ehIdioma(idioma)) return pronto(new Error(`idioma desconhecido: ${idioma}`), false);
    carregarArea(idioma, area as Area).then(
      (dados) => pronto(null, dados),
      (erro) => pronto(erro, false),
    );
  },
};

/** O idioma com que esta visita abre. */
export function idiomaDeAbertura(): Idioma {
  return idiomaInicial(
    idiomaGuardado(),
    typeof navigator === 'undefined' ? undefined : navigator.languages,
    idiomaDaContaLembrado(),
    idiomaDoLink(),
  );
}

/** O `?idioma=` do endereço atual, que as mensagens do Betinho põem nos links. */
export function idiomaDoLink(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('idioma');
  } catch {
    return null;
  }
}

/**
 * A configuração, separada da inicialização para poder ser MEDIDA.
 *
 * Ela sai daqui porque o critério de aceite mais importante do #536 — "só o
 * idioma em uso é baixado" — é sobre o que a configuração faz o i18next pedir
 * pelo cabo, e isso não dá para observar depois que o singleton global já está
 * de pé. O arquivo de preparação dos testes inicializa o i18next com os
 * catálogos em memória, então um teste que chamasse `iniciarIdioma` mediria o
 * nada e passaria. Ver `so-o-idioma-em-uso.test.ts`.
 */
export function configuracaoDoIdioma(idioma: Idioma) {
  return {
    lng: idioma,
    // ⚠️ SEM `fallbackLng`, e isso é decisão medida, não esquecimento.
    //
    // Com recuo declarado, o i18next resolve `es` como a hierarquia
    // `['es', 'pt']` e PRÉ-CARREGA as duas: um visitante peruano pagava o
    // catálogo português inteiro junto com o dele. O dobro do texto pelo cabo,
    // em silêncio, com o build verde e a tela correta — e o desempenho de
    // carregamento é exatamente o que este trabalho não podia piorar.
    //
    // O que substitui o recuo é a guarda de paridade: chave faltando não chega
    // na develop. Pagar 100% a mais de texto em toda visita para cobrir um caso
    // que o CI impede é a troca errada.
    //
    // `returnedObjectHandler` e o recuo para a própria chave continuam valendo
    // como último fio: se um catálogo falhar em rede, a tela mostra a chave em
    // vez de sumir. É pior que português, e é por isso que a guarda existe.
    fallbackLng: false as const,
    supportedLngs: [...IDIOMAS],
    ns: ['comum'],
    defaultNS: 'comum',
    // O React já escapa; escapar de novo transformaria acento em entidade.
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  };
}

let iniciado = false;

export function iniciarIdioma(): typeof i18next {
  if (iniciado) return i18next;
  iniciado = true;

  const idioma = idiomaDeAbertura();
  aplicarEfeitos(idioma);

  void i18next
    .use(carregadorDeTexto)
    .use(initReactI18next)
    .init(configuracaoDoIdioma(idioma));

  return i18next;
}

/** Troca o idioma: na hora, sem recarregar, e lembrando da escolha. */
export async function trocarIdioma(idioma: Idioma): Promise<void> {
  guardarIdioma(idioma);
  aplicarEfeitos(idioma);
  for (const ouvinte of ouvintesDeEscolha) {
    try {
      ouvinte(idioma);
    } catch {
      /* quem ouve não pode impedir a troca na tela */
    }
  }
  await i18next.changeLanguage(idioma);
}

/**
 * Abre a página num idioma SUGERIDO pela própria página, sem gravar escolha.
 *
 * É o caso da landing de anúncio (#596): a URL da Colômbia abre em espanhol
 * mesmo que o navegador diga português, porque o anúncio é de lá. Mas é uma
 * sugestão, e não uma escolha da pessoa — por isso não grava nada, e por isso
 * perde para quem JÁ escolheu um idioma no seletor.
 */
export async function abrirNoIdioma(idioma: Idioma): Promise<void> {
  if (ehIdioma(idiomaGuardado()?.toLowerCase())) return;
  if (idiomaAtivo() === idioma) return;
  aplicarEfeitos(idioma);
  await i18next.changeLanguage(idioma);
}

/** O idioma ativo agora, sempre um que o produto fala. */
export function idiomaAtivo(): Idioma {
  const atual = i18next.resolvedLanguage ?? i18next.language;
  return ehIdioma(atual) ? atual : IDIOMA_DE_REFERENCIA;
}
