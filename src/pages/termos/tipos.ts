/**
 * A forma do documento jurídico (Termos de Uso + Política de Privacidade).
 *
 * O texto mora fora da tela, um arquivo por idioma, e a tela só monta. Assim a
 * página não tem texto escrito à mão (a guarda de texto cru vale para ela), e
 * as versões em cada idioma ficam lado a lado para comparar.
 */
export type Bloco = {
  /** Subtítulo de subseção (ex.: "3.2 Plano Entrada"). */
  sub?: string;
  /** Parágrafo. */
  p?: string;
  /** Lista com marcadores. */
  itens?: string[];
};

export type Secao = {
  /** Faixa que abre uma parte do documento (ex.: "Política de Privacidade"). */
  divisor?: string;
  /** Número da seção. Mesmo número em todos os idiomas. */
  n?: string;
  titulo?: string;
  blocos: Bloco[];
};

export type DocumentoLegal = {
  /** Locale do Intl para escrever a data da versão. */
  locale: string;
  voltar: string;
  titulo: string;
  empresa: string;
  ultimaAtualizacao: string;
  /** Aviso de tradução: só nas versões que não são a original. */
  avisoDeTraducao?: string;
  avisoTitulo: string;
  avisoTexto: string;
  secoes: Secao[];
  rodape: string;
};
