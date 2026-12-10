import { describe, expect, it } from 'vitest';
import { sincronizarIdiomaDaConta } from './idioma-da-conta';

// ============================================================================
// O idioma anda entre o aparelho e a conta (#623)
// ============================================================================
// A conta é de onde o Betinho lê; o aparelho é onde a pessoa está agora. A
// regra é uma tabela de quatro linhas, e cada teste é uma linha.
// ============================================================================

describe('sincronizarIdiomaDaConta', () => {
  it('aparelho escolheu e a conta está vazia: a conta herda', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: 'es', daConta: null })).toEqual({
      abrirEm: null,
      gravarNaConta: 'es',
    });
  });

  it('aparelho e conta discordam: nada muda — cada aparelho fica como a pessoa deixou', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: 'pt', daConta: 'es' })).toEqual({
      abrirEm: null,
      gravarNaConta: null,
    });
  });

  it('aparelho sem escolha e conta com idioma: o site abre no da conta, sem gravar', () => {
    // É o caminho do /idioma do bot chegando ao site num celular novo.
    expect(sincronizarIdiomaDaConta({ doAparelho: null, daConta: 'es' })).toEqual({
      abrirEm: 'es',
      gravarNaConta: null,
    });
  });

  it('sem nada dos dois lados: nada', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: null, daConta: null })).toEqual({
      abrirEm: null,
      gravarNaConta: null,
    });
  });

  it('lixo guardado no aparelho conta como ausência, e não como escolha a herdar', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: 'en', daConta: 'es' })).toEqual({
      abrirEm: 'es',
      gravarNaConta: null,
    });
    expect(sincronizarIdiomaDaConta({ doAparelho: 'en', daConta: null })).toEqual({
      abrirEm: null,
      gravarNaConta: null,
    });
  });

  it('com ?idioma= no endereço, a conta não troca a página que o link abriu', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: null, daConta: 'pt', doLink: 'es' })).toEqual({
      abrirEm: null,
      gravarNaConta: null,
    });
    // link com lixo não conta
    expect(sincronizarIdiomaDaConta({ doAparelho: null, daConta: 'pt', doLink: 'en' }).abrirEm).toBe('pt');
  });

  it('aceita qualquer caixa dos dois lados', () => {
    expect(sincronizarIdiomaDaConta({ doAparelho: 'ES', daConta: undefined }).gravarNaConta).toBe('es');
    expect(sincronizarIdiomaDaConta({ doAparelho: undefined, daConta: 'PT' }).abrirEm).toBe('pt');
  });
});
