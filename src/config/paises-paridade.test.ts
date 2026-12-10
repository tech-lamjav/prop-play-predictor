import { describe, expect, it } from 'vitest';
import { PAISES } from './paises';
import { localeDaMoeda, moedaDoPais } from './moedas';
import { paisDoFuso } from './pais-do-fuso';
import * as servidor from '../../supabase/functions/shared/paises';

// ============================================================================
// A guarda que impede o site e o Betinho de discordarem sobre um país (#621)
// ============================================================================
// O site roda no navegador e o Betinho em Deno, então o que um país diz sobre
// a pessoa — moeda e fuso — existe duas vezes. Se uma cópia mudar e a outra
// não, o site mostra a banca em sol e o recibo do Telegram chega em real, e
// ninguém vê: tela e DM são lidas em momentos diferentes.
//
// Compara COMPORTAMENTO, país a país, e não texto.
// ============================================================================

describe('o site e o Betinho concordam sobre cada país', () => {
  it.each(PAISES.map((p) => [p.codigo]))('moeda de %s', (codigo) => {
    expect(servidor.moedaDoPais(codigo)).toBe(moedaDoPais(codigo));
  });

  it.each(PAISES.map((p) => [p.codigo]))('jeito de escrever a moeda de %s', (codigo) => {
    const moeda = moedaDoPais(codigo);
    expect(servidor.localeDaMoeda(moeda)).toBe(localeDaMoeda(moeda));
  });

  it.each(PAISES.map((p) => [p.codigo]))('o fuso principal de %s é um fuso de %s', (codigo) => {
    // O recuo do servidor, olhado pelo site, aponta de volta para o mesmo país.
    // É o que impede um fuso digitado errado de mandar o colombiano para o
    // relógio de outro lugar.
    const fuso = servidor.FUSO_PRINCIPAL_DO_PAIS[codigo];
    expect(fuso, `sem fuso principal para ${codigo}`).toBeTruthy();
    expect(paisDoFuso(fuso)).toBe(codigo);
  });

  it('país sem cadastro cai na mesma moeda padrão nas duas pontas', () => {
    expect(servidor.moedaDoPais(null)).toBe(moedaDoPais(null));
    expect(servidor.moedaDoPais('XX')).toBe(moedaDoPais('XX'));
  });
});
