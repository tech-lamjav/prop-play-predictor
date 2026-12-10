import { describe, expect, it } from 'vitest';
import publicRoutes from '@/seo/public-routes.json';
import {
  caminhoNoIdioma,
  decidirPelaUrl,
  ehCaminhoPublico,
  querEspanhol,
  separarIdiomaDoCaminho,
} from './caminho-por-idioma';

// ============================================================================
// O caminho de cada página no idioma (#633)
// ============================================================================
// As páginas públicas têm uma URL por idioma: `/futebol` e `/es/futebol`. As
// telas internas têm uma só. Estes testes conferem o que sai na URL, dados o
// caminho e o idioma — e nunca como o roteador chegou lá.
// ============================================================================

describe('caminhoNoIdioma · página pública', () => {
  it('ganha /es em espanhol e fica sem prefixo em português', () => {
    expect(caminhoNoIdioma('/futebol', 'es')).toBe('/es/futebol');
    expect(caminhoNoIdioma('/futebol', 'pt')).toBe('/futebol');
    expect(caminhoNoIdioma('/planos', 'es')).toBe('/es/planos');
  });

  it('a raiz em espanhol é /es, sem barra no fim', () => {
    expect(caminhoNoIdioma('/', 'es')).toBe('/es');
    expect(caminhoNoIdioma('/', 'pt')).toBe('/');
  });

  it('toda rota da tabela do SEO tem versão em espanhol', () => {
    for (const { path } of publicRoutes) {
      expect(caminhoNoIdioma(path, 'es')).toBe(path === '/' ? '/es' : `/es${path}`);
    }
  });

  it('as páginas públicas de futebol com parâmetro também', () => {
    expect(caminhoNoIdioma('/futebol/campeonatos', 'es')).toBe('/es/futebol/campeonatos');
    expect(caminhoNoIdioma('/futebol/campeonato/brasileirao-a', 'es')).toBe(
      '/es/futebol/campeonato/brasileirao-a',
    );
    expect(caminhoNoIdioma('/futebol/time/127', 'es')).toBe('/es/futebol/time/127');
    expect(caminhoNoIdioma('/futebol/jogo/998877', 'es')).toBe('/es/futebol/jogo/998877');
  });

  it('query string (utm, ref) e âncora atravessam intactas', () => {
    expect(caminhoNoIdioma('/futebol?utm_source=ig&ref=abc#hoje', 'es')).toBe(
      '/es/futebol?utm_source=ig&ref=abc#hoje',
    );
    expect(caminhoNoIdioma('/?ref=abc', 'es')).toBe('/es?ref=abc');
    expect(caminhoNoIdioma('/#planos', 'es')).toBe('/es#planos');
    expect(caminhoNoIdioma('/es/futebol?utm_source=ig#hoje', 'pt')).toBe('/futebol?utm_source=ig#hoje');
  });

  it('é idempotente e troca de um idioma para o outro', () => {
    expect(caminhoNoIdioma('/es/futebol', 'es')).toBe('/es/futebol');
    expect(caminhoNoIdioma('/es/futebol', 'pt')).toBe('/futebol');
    expect(caminhoNoIdioma('/es', 'pt')).toBe('/');
    expect(caminhoNoIdioma('/es/', 'pt')).toBe('/');
  });
});

describe('caminhoNoIdioma · tela interna nunca ganha prefixo', () => {
  it.each(['/auth', '/auth/callback', '/inicio', '/perfil', '/futebol/oportunidades', '/socios', '/onboarding?product=betinho'])(
    '%s',
    (caminho) => {
      expect(caminhoNoIdioma(caminho, 'es')).toBe(caminho);
      expect(caminhoNoIdioma(caminho, 'pt')).toBe(caminho);
    },
  );

  it('/es diante de tela interna não é desfeito: é endereço que não existe (404)', () => {
    expect(caminhoNoIdioma('/es/auth', 'pt')).toBe('/es/auth');
    expect(caminhoNoIdioma('/es/rota-inexistente', 'es')).toBe('/es/rota-inexistente');
  });

  it('endereço externo, relativo ou mailto volta como veio', () => {
    expect(caminhoNoIdioma('https://wa.me/55', 'es')).toBe('https://wa.me/55');
    expect(caminhoNoIdioma('//cdn.exemplo.com/a', 'es')).toBe('//cdn.exemplo.com/a');
    expect(caminhoNoIdioma('mailto:a@b.c', 'es')).toBe('mailto:a@b.c');
    expect(caminhoNoIdioma('?dia=amanha', 'es')).toBe('?dia=amanha');
  });
});

describe('separarIdiomaDoCaminho · o inverso', () => {
  it('descobre o idioma pela URL e tira o prefixo', () => {
    expect(separarIdiomaDoCaminho('/es/futebol')).toEqual({ idioma: 'es', caminho: '/futebol' });
    expect(separarIdiomaDoCaminho('/es')).toEqual({ idioma: 'es', caminho: '/' });
    expect(separarIdiomaDoCaminho('/es/')).toEqual({ idioma: 'es', caminho: '/' });
    expect(separarIdiomaDoCaminho('/es?ref=x#a')).toEqual({ idioma: 'es', caminho: '/?ref=x#a' });
  });

  it('sem prefixo, a URL não diz idioma', () => {
    expect(separarIdiomaDoCaminho('/futebol')).toEqual({ idioma: null, caminho: '/futebol' });
    // `/estatisticas` começa com "es", mas não com o prefixo.
    expect(separarIdiomaDoCaminho('/estatisticas')).toEqual({ idioma: null, caminho: '/estatisticas' });
  });
});

describe('ehCaminhoPublico', () => {
  it('reconhece com e sem barra final', () => {
    expect(ehCaminhoPublico('/futebol')).toBe(true);
    expect(ehCaminhoPublico('/futebol/')).toBe(true);
    expect(ehCaminhoPublico('/')).toBe(true);
  });

  it('não confunde sub-rota interna com a pública', () => {
    expect(ehCaminhoPublico('/futebol/jogo/1/extra')).toBe(false);
    expect(ehCaminhoPublico('/bolao/123')).toBe(false);
  });
});

describe('querEspanhol · quem vai para /es', () => {
  it('a escolha guardada manda, nos dois sentidos', () => {
    expect(querEspanhol('es', ['pt-BR'])).toBe(true);
    expect(querEspanhol('pt', ['es-CO', 'es'])).toBe(false);
  });

  it('sem escolha, vale o primeiro idioma suportado da lista, na ordem do idiomaInicial', () => {
    expect(querEspanhol(null, ['es-CO', 'es'])).toBe(true);
    expect(querEspanhol(null, ['pt-BR', 'es'])).toBe(false);
    // Inglês primeiro e espanhol em segundo: o espanhol é o primeiro suportado.
    expect(querEspanhol(null, ['en-US', 'es'])).toBe(true);
  });

  it('sem nenhum idioma suportado na lista, fica no português (o robô do Google)', () => {
    expect(querEspanhol(null, ['en-US'])).toBe(false);
    expect(querEspanhol(null, ['en-US', 'en', 'fr'])).toBe(false);
    expect(querEspanhol(undefined, undefined)).toBe(false);
  });
});

describe('decidirPelaUrl · a página fica ou vai para /es', () => {
  it('/es abre em espanhol mesmo com navegador e escolha em português', () => {
    expect(decidirPelaUrl('/es/futebol', 'pt', ['pt-BR'])).toEqual({ idioma: 'es', destino: null });
    expect(decidirPelaUrl('/es', null, ['pt-BR'])).toEqual({ idioma: 'es', destino: null });
  });

  it('/futebol com navegador em espanhol vai para /es/futebol, com utm e âncora', () => {
    expect(decidirPelaUrl('/futebol?utm_source=ig#hoje', null, ['es-CO'])).toEqual({
      idioma: 'es',
      destino: '/es/futebol?utm_source=ig#hoje',
    });
    expect(decidirPelaUrl('/', null, ['es-CO'])).toEqual({ idioma: 'es', destino: '/es' });
  });

  it('escolha guardada em português com navegador em espanhol: fica', () => {
    expect(decidirPelaUrl('/futebol', 'pt', ['es-CO'])).toEqual({ idioma: 'pt', destino: null });
    expect(decidirPelaUrl('/futebol', 'pt', ['es'])).toEqual({ idioma: 'pt', destino: null });
  });

  it("navegador ['en-US', 'es'] vai para /es", () => {
    expect(decidirPelaUrl('/futebol', null, ['en-US', 'es'])).toEqual({
      idioma: 'es',
      destino: '/es/futebol',
    });
  });

  it('robô em inglês: fica, e lê o português', () => {
    expect(decidirPelaUrl('/futebol', null, ['en-US'])).toEqual({ idioma: 'pt', destino: null });
    expect(decidirPelaUrl('/', null, ['en-US', 'en'])).toEqual({ idioma: 'pt', destino: null });
  });

  it('tela interna nunca redireciona, e a URL não decide o idioma', () => {
    expect(decidirPelaUrl('/auth', 'es', ['es-CO'])).toEqual({ idioma: null, destino: null });
    expect(decidirPelaUrl('/inicio', null, ['es-CO'])).toEqual({ idioma: null, destino: null });
  });

  it('/es diante de rota inexistente não é página pública: cai no 404', () => {
    expect(decidirPelaUrl('/es/rota-inexistente', null, ['es'])).toEqual({ idioma: null, destino: null });
  });
});
