import { ehIdioma, type Idioma } from './idiomas';

/**
 * O que fazer quando a pessoa entra, com o idioma do aparelho e o da conta.
 *
 * PURA, como `idiomaInicial`: quem lê armazenamento, banco e i18next é o
 * `useContextoDaConta`. A regra cabe numa tabela:
 *
 * | aparelho  | conta  | o que acontece                                  |
 * |-----------|--------|-------------------------------------------------|
 * | escolheu  | vazia  | a conta herda a escolha do aparelho             |
 * | escolheu  | outra  | nada: cada aparelho fica como a pessoa deixou   |
 * | nada      | tem    | o site abre no idioma da conta, sem gravar      |
 * | nada      | vazia  | nada                                            |
 *
 * ⚠️ "Abrir" NÃO grava escolha no aparelho. Se gravasse, o idioma da conta
 * viraria escolha local, e a próxima troca pelo `/idioma` no bot não chegaria
 * mais a este navegador.
 *
 * ⚠️ A conta herda do aparelho só quando está VAZIA. Quem já escolheu na conta
 * (pelo bot, ou em outro aparelho) não pode ter a escolha trocada por abrir o
 * site num navegador que guardou outra coisa há meses.
 */
export function sincronizarIdiomaDaConta({
  doAparelho,
  daConta,
  doLink,
}: {
  doAparelho: string | null | undefined;
  daConta: string | null | undefined;
  /**
   * O `?idioma=` do endereço (#624). Quando existe, a página já abriu nele e a
   * conta não a troca: a pessoa tocou num link de uma mensagem naquele idioma.
   */
  doLink?: string | null;
}): { abrirEm: Idioma | null; gravarNaConta: Idioma | null } {
  const aparelho = doAparelho?.toLowerCase();
  const conta = daConta?.toLowerCase();

  if (ehIdioma(aparelho)) {
    return { abrirEm: null, gravarNaConta: ehIdioma(conta) ? null : aparelho };
  }
  if (ehIdioma(doLink?.toLowerCase())) return { abrirEm: null, gravarNaConta: null };
  return { abrirEm: ehIdioma(conta) ? conta : null, gravarNaConta: null };
}
