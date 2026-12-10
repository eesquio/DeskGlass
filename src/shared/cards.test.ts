import { describe, expect, it } from 'vitest';
import {
  applyCardPatch,
  cardPatchSchema,
  cardDisplayNames,
  createCard,
  currentCardSize,
  setCardPlacement,
} from './cards';
import type { Placement } from './types';

const placement = (monitorKey: string, updatedAt: number): Placement => ({
  monitorKey,
  anchorX: 'left',
  anchorY: 'top',
  offsetX: 10,
  offsetY: 10,
  width: 300,
  height: 200,
  areaWidth: 1920,
  areaHeight: 1040,
  updatedAt,
});

describe('createCard', () => {
  it('cria um card destravado, com tema padrão e sem posição salva', () => {
    expect(
      createCard({ id: 'c1', widgetType: 'clock', layout: 'digital', config: { a: 1 }, now: 7 }),
    ).toEqual({
      id: 'c1',
      widgetType: 'clock',
      layout: 'digital',
      config: { a: 1 },
      appearance: { themeId: 'vidro-fosco', overrides: {} },
      locked: false,
      placements: {},
      createdAt: 7,
    });
  });
});

describe('applyCardPatch', () => {
  it('altera só os campos enviados e preserva id e posições', () => {
    const card = setCardPlacement(
      createCard({ id: 'c1', widgetType: 'clock', layout: 'digital', config: {}, now: 1 }),
      'A',
      placement('A', 1),
    );
    const patched = applyCardPatch(card, { locked: true, config: { seconds: true } });
    expect(patched.locked).toBe(true);
    expect(patched.config).toEqual({ seconds: true });
    expect(patched.layout).toBe('digital');
    expect(patched.placements).toEqual(card.placements);
    expect(patched.id).toBe('c1');
  });
});

describe('setCardPlacement', () => {
  it('grava a posição de uma topologia sem apagar as outras', () => {
    const base = createCard({ id: 'c1', widgetType: 'clock', layout: 'x', config: {}, now: 1 });
    const one = setCardPlacement(base, 'DELL | LG', placement('LG', 1));
    const two = setCardPlacement(one, 'DELL', placement('DELL', 2));
    expect(Object.keys(two.placements).sort()).toEqual(['DELL', 'DELL | LG']);
    expect(base.placements).toEqual({});
  });
});

describe('cardDisplayNames', () => {
  const nameOf = (type: string) => ({ clock: 'Hora', date: 'Data' })[type] ?? type;

  it('numera só os widgets repetidos, na ordem dos cards', () => {
    const names = cardDisplayNames(
      [
        { id: 'a', widgetType: 'clock' },
        { id: 'b', widgetType: 'date' },
        { id: 'c', widgetType: 'clock' },
      ],
      nameOf,
    );
    expect([...names.entries()]).toEqual([
      ['a', 'Hora'],
      ['b', 'Data'],
      ['c', 'Hora 2'],
    ]);
  });
});

describe('currentCardSize', () => {
  const fallback = { width: 300, height: 130 };
  const baseCard = createCard({
    id: 'c1',
    widgetType: 'clock',
    layout: 'digital',
    config: {},
    now: 1,
  });

  it('usa o placement atualizado por último', () => {
    const card = setCardPlacement(
      setCardPlacement(baseCard, 'A', { ...placement('A', 5), width: 200, height: 100 }),
      'B',
      { ...placement('B', 9), width: 420, height: 170 },
    );
    expect(currentCardSize(card, fallback)).toEqual({ width: 420, height: 170 });
  });

  it('sem placements usa o tamanho padrão', () => {
    expect(currentCardSize({ ...baseCard, placements: {} }, fallback)).toEqual(fallback);
  });
});

describe('aparência do card', () => {
  const card = createCard({
    id: 'c1',
    widgetType: 'clock',
    layout: 'digital',
    config: {},
    now: 1,
    themeId: 'neon',
  });

  it('card novo usa o tema pedido, sem ajustes', () => {
    expect(card.appearance).toEqual({ themeId: 'neon', overrides: {} });
  });

  it('patch troca o tema e substitui os ajustes por inteiro', () => {
    const a = applyCardPatch(card, { appearance: { overrides: { radius: 4, opacity: 0.5 } } });
    const b = applyCardPatch(a, { appearance: { themeId: 'claro', overrides: { radius: 8 } } });
    expect(b.appearance).toEqual({ themeId: 'claro', overrides: { radius: 8 } });
  });

  it('o schema do patch recusa campos desconhecidos e valores fora dos limites', () => {
    expect(cardPatchSchema.safeParse({ appearance: { foo: 1 } }).success).toBe(false);
    expect(cardPatchSchema.safeParse({ appearance: { overrides: { opacity: 3 } } }).success).toBe(
      false,
    );
    expect(
      cardPatchSchema.safeParse({ appearance: { overrides: { background: 'red' } } }).success,
    ).toBe(false);
  });
});
