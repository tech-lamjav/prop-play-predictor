import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import ptFutebol from '@/i18n/locales/pt/futebol.json';
import esFutebol from '@/i18n/locales/es/futebol.json';
import { Seo } from '@/components/Seo';
import {
  headDoCampeonato,
  headDoJogo,
  headDoTime,
  type TraduzirSeo,
} from './head-do-futebol';

// ============================================================================
// O <head> das páginas de campeonato, time e jogo (#639)
// ============================================================================
// O que se confere é o que a aba e o robô recebem: título, descrição e
// canonical, nos dois idiomas, a partir dos dados da página. O `t` lê o
// catálogo de verdade (pt e es), então chave faltando ou texto trocado de
// idioma reprova aqui.
// ============================================================================

/** Um `t` mínimo sobre o catálogo: chave com ponto e `{{valor}}`. */
function tradutor(catalogo: unknown): TraduzirSeo {
  return (chave, valores = {}) => {
    const texto = chave
      .split('.')
      .reduce<unknown>((no, parte) => (no as Record<string, unknown> | undefined)?.[parte], catalogo);
    if (typeof texto !== 'string') throw new Error(`chave ausente no catálogo: ${chave}`);
    return texto.replace(/\{\{(\w+)\}\}/g, (_, nome) => String(valores[nome] ?? ''));
  };
}

const tPt = tradutor(ptFutebol);
const tEs = tradutor(esFutebol);

describe('head do campeonato', () => {
  it('título, descrição e canonical próprios em português', () => {
    const head = headDoCampeonato(tPt, { slug: 'brasileirao', liga: 'Brasileirão', temporada: 2026 });
    expect(head.title).toBe('Brasileirão: jogos, tabela e artilheiros | Smart Betting');
    expect(head.description).toContain('Brasileirão 2026:');
    expect(head.path).toBe('/futebol/campeonato/brasileirao');
  });

  it('em espanhol, com o glossário pan-hispânico (fecha, goleadores)', () => {
    const head = headDoCampeonato(tEs, { slug: 'libertadores', liga: 'Libertadores', temporada: 2026 });
    expect(head.title).toBe('Libertadores: partidos, tabla y goleadores | Smart Betting');
    expect(head.description).toContain('fecha');
    expect(head.path).toBe('/futebol/campeonato/libertadores');
  });

  it('sem temporada carregada, a descrição não deixa buraco antes dos dois-pontos', () => {
    const head = headDoCampeonato(tPt, { slug: 'brasileirao', liga: 'Brasileirão', temporada: null });
    expect(head.description.startsWith('Brasileirão: ')).toBe(true);
  });

  it('ligas diferentes dão títulos e canonicals diferentes', () => {
    const a = headDoCampeonato(tPt, { slug: 'brasileirao', liga: 'Brasileirão' });
    const b = headDoCampeonato(tPt, { slug: 'premier_league', liga: 'Premier League' });
    expect(a.title).not.toBe(b.title);
    expect(a.path).not.toBe(b.path);
  });
});

describe('head do time', () => {
  it('usa o nome do time nos dois idiomas', () => {
    const dados = { teamId: 121, time: 'Palmeiras', liga: 'Brasileirão', competicao: 'brasileirao' };
    expect(headDoTime(tPt, dados).title).toBe('Palmeiras: estatísticas e próximos jogos | Smart Betting');
    expect(headDoTime(tEs, dados).title).toBe('Palmeiras: estadísticas y próximos partidos | Smart Betting');
    expect(headDoTime(tEs, dados).description).toContain('córners');
  });

  it('canonical sem query na competição padrão, e com ?c= nas outras', () => {
    expect(headDoTime(tPt, { teamId: 121, time: 'Palmeiras', liga: 'x', competicao: 'brasileirao' }).path)
      .toBe('/futebol/time/121');
    expect(headDoTime(tPt, { teamId: 121, time: 'Palmeiras', liga: 'x', competicao: 'libertadores' }).path)
      .toBe('/futebol/time/121?c=libertadores');
  });

  it('enquanto o perfil não chegou, usa a copy genérica, e não a da home', () => {
    const head = headDoTime(tPt, { teamId: 121, time: null, liga: 'x', competicao: 'brasileirao' });
    expect(head.title).toContain('Time de futebol');
    expect(head.path).toBe('/futebol/time/121');
  });
});

describe('head do jogo', () => {
  const dados = { fixtureId: 9001, mandante: 'Palmeiras', visitante: 'Flamengo', liga: 'Brasileirão', data: '05/09' };

  it('português usa "x" e o vocabulário do glossário (confronto direto)', () => {
    const head = headDoJogo(tPt, dados);
    expect(head.title).toBe('Palmeiras x Flamengo: análise e odds · Brasileirão | Smart Betting');
    expect(head.description).toContain('confronto direto');
    expect(head.description).toContain('05/09');
    expect(head.path).toBe('/futebol/jogo/9001');
  });

  it('espanhol usa "vs", cuotas e historial', () => {
    const head = headDoJogo(tEs, dados);
    expect(head.title).toBe('Palmeiras vs Flamengo: análisis y cuotas · Brasileirão | Smart Betting');
    expect(head.description).toContain('historial');
    expect(head.description).toContain('cuotas');
  });

  it('sem os dois times, copy genérica com o canonical do jogo', () => {
    const head = headDoJogo(tEs, { ...dados, mandante: null });
    expect(head.title).toContain('Partido de fútbol');
    expect(head.path).toBe('/futebol/jogo/9001');
  });
});

describe('o <Seo> monta o head na aba', () => {
  it('título e canonical próprios saem no documento', async () => {
    const head = headDoCampeonato(tPt, { slug: 'brasileirao', liga: 'Brasileirão', temporada: 2026 });
    render(
      <HelmetProvider>
        <Seo {...head} />
      </HelmetProvider>,
    );
    await waitFor(() => expect(document.title).toBe(head.title));
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://www.smartbetting.app/futebol/campeonato/brasileirao',
    );
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      head.description,
    );
  });

  it('as três páginas montam o <Seo> com o head delas', () => {
    const ler = (p: string) => readFileSync(resolve(__dirname, '../pages', p), 'utf8');
    expect(ler('FutebolCampeonato.tsx')).toMatch(/<Seo \{\.\.\.headDoCampeonato\(/);
    expect(ler('FutebolTime.tsx')).toMatch(/<Seo \{\.\.\.headDoTime\(/);
    expect(ler('FutebolJogo.tsx')).toMatch(/<Seo \{\.\.\.headDoJogo\(/);
  });
});
