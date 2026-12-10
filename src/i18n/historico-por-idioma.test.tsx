import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18next from 'i18next';
import { createMemoryHistory, type History } from '@remix-run/router';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { RoteadorComHistorico } from './RoteadorComHistorico';
import { criarHistoricoPorIdioma } from './historico-por-idioma';
import { decidirPelaUrl } from './caminho-por-idioma';
import { aplicarIdiomaDaUrl, idiomaDasRotas, idiomaGuardado, trocarIdioma } from './init';
import type { Idioma } from './idiomas';
import { SeletorDeIdioma } from '@/components/SeletorDeIdioma';

// ============================================================================
// O histórico do site e o prefixo /es (#633)
// ============================================================================
// O que se confere é o que sai na barra de endereço e o que o roteador vê,
// dados o idioma e o endereço — não como o roteador chegou lá.
// ============================================================================

function montar(entrada: string, regras: { idioma: () => Idioma; navegador?: string[]; guardado?: string | null }) {
  const base = createMemoryHistory({ initialEntries: [entrada], v5Compat: true });
  let aplicado: Idioma | null = null;
  const historico = criarHistoricoPorIdioma(base, {
    idioma: regras.idioma,
    decidir: (e) => decidirPelaUrl(e, regras.guardado ?? null, regras.navegador ?? ['pt-BR']),
    aplicar: (i) => {
      aplicado = i;
    },
  });
  return { base, historico, aplicado: () => aplicado };
}

const url = (h: History) => h.location.pathname + h.location.search + h.location.hash;

describe('criarHistoricoPorIdioma · para dentro e para fora', () => {
  it('o roteador vê /futebol quando a barra diz /es/futebol', () => {
    const { historico } = montar('/es/futebol?utm_source=ig#hoje', { idioma: () => 'es' });
    expect(historico.location.pathname).toBe('/futebol');
    expect(historico.location.search).toBe('?utm_source=ig');
    expect(historico.location.hash).toBe('#hoje');
  });

  it('/es diante de rota inexistente chega ao roteador como veio, para cair no 404', () => {
    const { historico } = montar('/es/rota-inexistente', { idioma: () => 'es' });
    expect(historico.location.pathname).toBe('/es/rota-inexistente');
  });

  it('navegar em espanhol põe o prefixo nas páginas públicas e só nelas', () => {
    const { base, historico } = montar('/es', { idioma: () => 'es' });
    historico.push('/planos?ref=abc');
    expect(url(base)).toBe('/es/planos?ref=abc');
    historico.push({ pathname: '/futebol/jogo/123', hash: '#odds' });
    expect(url(base)).toBe('/es/futebol/jogo/123#odds');
    historico.push('/auth');
    expect(url(base)).toBe('/auth');
  });

  it('em português, nada ganha prefixo', () => {
    const { base, historico } = montar('/', { idioma: () => 'pt' });
    historico.push('/futebol');
    expect(url(base)).toBe('/futebol');
  });

  it('o href dos links sai no idioma ativo', () => {
    const { historico } = montar('/es', { idioma: () => 'es' });
    expect(historico.createHref({ pathname: '/futebol', search: '?a=1' })).toBe('/es/futebol?a=1');
    expect(historico.createHref({ pathname: '/auth' })).toBe('/auth');
  });

  it('voltar para uma URL /es reimpõe o espanhol', () => {
    const { base, historico, aplicado } = montar('/es/futebol', { idioma: () => 'pt', guardado: 'pt' });
    historico.listen(() => {});
    historico.push('/planos');
    expect(url(base)).toBe('/planos');
    act(() => base.go(-1));
    expect(aplicado()).toBe('es');
  });

  it('chegar numa URL sem prefixo com a escolha em espanhol substitui pela versão /es', () => {
    const { base, historico } = montar('/', { idioma: () => 'pt', guardado: 'es' });
    const vistos: string[] = [];
    historico.listen((m) => vistos.push(m.location.pathname));
    base.push('/futebol?utm_source=ig');
    expect(url(base)).toBe('/es/futebol?utm_source=ig');
    // O roteador só vê o endereço final, já sem o prefixo.
    expect(vistos).toEqual(['/futebol']);
  });
});

// ----------------------------------------------------------------------------
// O seletor numa página pública troca a URL
// ----------------------------------------------------------------------------

function Onde() {
  const local = useLocation();
  return <p data-testid="onde">{local.pathname}</p>;
}

describe('SeletorDeIdioma · numa página pública troca a URL', () => {
  let base: History;

  beforeEach(async () => {
    localStorage.clear();
    await trocarIdioma('pt');
    localStorage.clear();
  });

  afterEach(async () => {
    await i18next.changeLanguage('pt');
    await trocarIdioma('pt');
    localStorage.clear();
  });

  function renderizar(entrada: string) {
    base = createMemoryHistory({ initialEntries: [entrada], v5Compat: true });
    const historico = criarHistoricoPorIdioma(base, {
      idioma: idiomaDasRotas,
      decidir: (e) => decidirPelaUrl(e, idiomaGuardado(), ['pt-BR']),
      aplicar: aplicarIdiomaDaUrl,
    });
    render(
      <RoteadorComHistorico history={historico}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <Onde />
                <SeletorDeIdioma />
                <Link to="/planos">planos</Link>
                <Link to="/auth">entrar</Link>
              </>
            }
          />
        </Routes>
      </RoteadorComHistorico>,
    );
  }

  it('escolher espanhol leva para /es, e português volta para a URL sem prefixo, com utm e âncora', async () => {
    renderizar('/futebol?utm_source=ig&ref=abc#hoje');
    await userEvent.click(screen.getByRole('button', { name: /Español/ }));
    expect(url(base)).toBe('/es/futebol?utm_source=ig&ref=abc#hoje');
    expect(screen.getByTestId('onde').textContent).toBe('/futebol');
    expect(idiomaGuardado()).toBe('es');

    // Os links internos mantêm o prefixo; o de login não ganha.
    expect(screen.getByRole('link', { name: 'planos' }).getAttribute('href')).toBe('/es/planos');
    expect(screen.getByRole('link', { name: 'entrar' }).getAttribute('href')).toBe('/auth');

    await userEvent.click(screen.getByRole('button', { name: /Português/ }));
    expect(url(base)).toBe('/futebol?utm_source=ig&ref=abc#hoje');
    expect(idiomaGuardado()).toBe('pt');
    expect(screen.getByRole('link', { name: 'planos' }).getAttribute('href')).toBe('/planos');
  });

  it('numa tela interna, o seletor troca o idioma e deixa a URL', async () => {
    renderizar('/inicio');
    await userEvent.click(screen.getByRole('button', { name: /Español/ }));
    expect(url(base)).toBe('/inicio');
  });
});
