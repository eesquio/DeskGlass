import { describe, expect, it } from 'vitest';
import type { LiveState } from '@shared/live';
import type { Radio, RadioState } from '@shared/radios';
import { tileFor } from './logic';

const live = (radios: Radio[], airplane: boolean | null = false): LiveState<RadioState> => ({
  status: 'ok',
  value: { radios, airplane },
});
const radio = (kind: Radio['kind'], state: Radio['state']): Radio => ({ kind, name: kind, state });

describe('tileFor', () => {
  it('rádio ligado ou desligado pode ser trocado pelo card', () => {
    expect(tileFor('wifi', live([radio('wifi', 'on')]))).toMatchObject({
      label: 'Wi-Fi',
      status: 'Ligado',
      on: true,
      action: 'toggle',
    });
    expect(tileFor('bluetooth', live([radio('bluetooth', 'off')]))).toMatchObject({
      status: 'Desligado',
      on: false,
      action: 'toggle',
    });
  });

  it('dois adaptadores do mesmo tipo: ligado se algum estiver', () => {
    const state = live([radio('bluetooth', 'disabled'), radio('bluetooth', 'on')]);
    expect(tileFor('bluetooth', state)).toMatchObject({ on: true, action: 'toggle' });
  });

  it('sem adaptador, bloqueado ou estado desconhecido: explica e abre o Windows', () => {
    for (const [state, status] of [
      [live([]), 'Sem adaptador'],
      [live([radio('wifi', 'disabled')]), 'Bloqueado'],
      [live([radio('wifi', 'unknown')]), 'Ver no Windows'],
    ] as const) {
      const tile = tileFor('wifi', state);
      expect(tile).toMatchObject({ status, on: false, action: 'open', page: 'wifi' });
      expect(tile.hint).not.toBe('');
    }
  });

  it('modo avião mostra o estado, mas sempre abre a página do Windows', () => {
    expect(tileFor('airplane', live([], true))).toMatchObject({
      status: 'Ligado',
      on: true,
      action: 'open',
      page: 'airplane',
    });
    expect(tileFor('airplane', live([], null))).toMatchObject({ status: 'Ver no Windows' });
  });

  it('helper fora do ar: não afirma um estado antigo e ainda abre o Windows', () => {
    const down = { ...live([radio('wifi', 'on')], true), status: 'unavailable' as const };
    for (const kind of ['wifi', 'airplane'] as const) {
      expect(tileFor(kind, down)).toMatchObject({
        status: 'Ver no Windows',
        on: false,
        action: 'open',
      });
    }
    expect(tileFor('wifi', { status: 'idle', value: null })).toMatchObject({
      status: 'Lendo…',
      action: 'none',
    });
  });
});
