import { describe, expect, it } from 'vitest';
import { lerNumerosDaLp } from './use-numeros-da-lp';

describe('os números da LP vindos do mart (#600)', () => {
  it('aceita a resposta da get_lp_numeros', () => {
    expect(
      lerNumerosDaLp({ jogos: 6210, campeonatos: 24, oportunidades: 1502, consultado_em: '2026-12-10T12:00:00Z' }),
    ).toEqual({ jogos: 6210, campeonatos: 24, oportunidades: 1502 });
  });

  it('resposta vazia, zerada ou fora do formato não vira número na página', () => {
    expect(lerNumerosDaLp(null)).toBeNull();
    expect(lerNumerosDaLp({ jogos: 0, campeonatos: 24, oportunidades: 1502 })).toBeNull();
    expect(lerNumerosDaLp({ jogos: '6210', campeonatos: 24, oportunidades: 1502 })).toBeNull();
  });
});
