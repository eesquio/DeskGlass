import { describe, expect, it } from 'vitest';
import { IncomingDrag } from './incomingDrag';

/** Sequência de leituras: [botão pressionado, card sob o ponteiro] → card que recebe o arraste. */
const play = (steps: [boolean, string | null][]) => {
  const drag = new IncomingDrag();
  return steps.map(([down, card]) => drag.step(down, card));
};

describe('IncomingDrag', () => {
  it('botão pressionado fora e ponteiro entrando no card: arraste de fora', () => {
    expect(
      play([
        [false, null],
        [true, null],
        [true, 'a'],
        [true, 'a'],
        [true, 'b'],
        [false, 'b'],
      ]),
    ).toEqual([null, null, 'a', 'a', 'b', null]);
  });

  it('botão pressionado sobre um card: a pessoa está movendo o card', () => {
    expect(
      play([
        [false, 'a'],
        [true, 'a'],
        [true, null],
        [true, 'b'],
        [false, 'b'],
      ]),
    ).toEqual([null, null, null, null, null]);
  });

  it('começou a observar com o botão já pressionado: não dá para saber, não é arraste', () => {
    expect(
      play([
        [true, null],
        [true, 'a'],
        [false, 'a'],
        [true, null],
        [true, 'a'],
      ]),
    ).toEqual([null, null, null, null, 'a']);
  });
});
