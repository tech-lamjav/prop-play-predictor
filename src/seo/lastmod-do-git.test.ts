import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  commitsDaBorda,
  dataDoUltimoCommit,
  lastmodDaRota,
  rodarGit,
} from '../../scripts/lastmod-do-git.mjs';
import publicRoutes from './public-routes.json';

// ============================================================================
// O lastmod do sitemap vem do git (#639)
// ============================================================================
// A data escrita à mão ficou parada em julho/2026. Agora cada rota declara os
// arquivos da página, e o lastmod é a data do último commit que tocou neles.
// Sem histórico (sem git, ou clone raso que não alcança o commit), cai na
// data escrita.
// ============================================================================

const RAIZ = resolve(__dirname, '../..');
type Git = (args: string[]) => string | null;

/** Um git de mentira que responde o `log` com o que o teste mandar. */
const gitQueResponde = (saida: string | null): Git => (args) =>
  args[0] === 'log' ? saida : null;

const rotaExemplo = {
  path: '/futebol',
  arquivos: ['src/pages/FutebolHoje.tsx'],
  sitemap: { changefreq: 'daily', priority: '0.9', lastmod: '2026-07-24' },
};

describe('lastmod a partir do git', () => {
  it('usa a data do último commit dos arquivos da rota', () => {
    const git = gitQueResponde('abc123 2026-11-30');
    expect(lastmodDaRota(rotaExemplo, git, new Set())).toEqual({ lastmod: '2026-11-30', origem: 'git' });
  });

  it('pede ao git só os arquivos da rota', () => {
    const chamadas: string[][] = [];
    const git: Git = (args) => {
      chamadas.push(args);
      return 'abc 2026-11-30';
    };
    dataDoUltimoCommit(['a.tsx', 'b.tsx'], git);
    expect(chamadas[0].slice(-3)).toEqual(['--', 'a.tsx', 'b.tsx']);
  });

  it('sem git (build fora do repositório), cai na data escrita', () => {
    expect(lastmodDaRota(rotaExemplo, gitQueResponde(null), new Set())).toEqual({
      lastmod: '2026-07-24',
      origem: 'escrita',
    });
  });

  it('sem commit nos arquivos, cai na data escrita', () => {
    expect(lastmodDaRota(rotaExemplo, gitQueResponde(''), new Set()).origem).toBe('escrita');
  });

  it('rota sem arquivos declarados cai na data escrita', () => {
    const { arquivos: _, ...semArquivos } = rotaExemplo;
    expect(lastmodDaRota(semArquivos, gitQueResponde('abc 2026-11-30'), new Set()).origem).toBe('escrita');
  });

  it('clone raso: o commit da borda não vale (finge criar todos os arquivos)', () => {
    const git = gitQueResponde('borda1 2026-12-09');
    expect(lastmodDaRota(rotaExemplo, git, new Set(['borda1']))).toEqual({
      lastmod: '2026-07-24',
      origem: 'escrita',
    });
  });
});

describe('a tabela de rotas declara os arquivos de cada página', () => {
  it('toda rota tem arquivos, e todos existem no repositório', () => {
    for (const rota of publicRoutes) {
      expect(rota.arquivos, rota.path).toBeInstanceOf(Array);
      expect(rota.arquivos.length, rota.path).toBeGreaterThan(0);
      for (const arquivo of rota.arquivos) {
        expect(existsSync(resolve(RAIZ, arquivo)), `${rota.path}: ${arquivo}`).toBe(true);
      }
    }
  });
});

// Com o histórico real: só roda num clone completo. Num clone raso (CI com
// profundidade limitada) as datas caem na reserva, e é isso que o bloco de
// cima já garante.
const git: Git = (args) => rodarGit(args, RAIZ);
const borda = commitsDaBorda(git);
const temHistorico = git(['rev-parse', '--is-shallow-repository']) === 'false';

describe.runIf(temHistorico)('lastmod com o histórico real do repositório', () => {
  const rotas = publicRoutes.filter((r) => r.sitemap) as (typeof rotaExemplo)[];

  it('cada rota bate com o último commit dos arquivos dela', () => {
    for (const rota of rotas) {
      const esperado = git(['log', '-1', '--format=%cs', '--', ...rota.arquivos]);
      expect(lastmodDaRota(rota, git, borda).lastmod, rota.path).toBe(esperado);
    }
  });

  it('o lastmod varia por rota, e não é uma data só para o site inteiro', () => {
    const datas = new Set(rotas.map((r) => lastmodDaRota(r, git, borda).lastmod));
    expect(datas.size).toBeGreaterThan(1);
  });
});
