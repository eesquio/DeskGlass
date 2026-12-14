import { describe, expect, it } from 'vitest';
import { fitBar, fitGrid } from './sizing';

describe('fitBar', () => {
  it('barra mais alta, ícones maiores', () => {
    const at = (width: number, height: number) => fitBar({ width, height }, 5).icon;
    expect(at(320, 80)).toBeGreaterThan(at(200, 50));
    expect(at(700, 140)).toBeGreaterThan(at(320, 80));
  });

  it('tudo cabe, com folga para o ícone crescer', () => {
    for (const size of [
      { width: 120, height: 70 },
      { width: 320, height: 80 },
      { width: 80 + 40, height: 600 },
      { width: 900, height: 900 },
    ]) {
      for (const count of [1, 2, 5, 12, 30]) {
        const { icon, columns } = fitBar(size, count);
        const rows = Math.ceil(count / columns);
        if (icon === 16) continue; // mínimo: rola
        expect(columns * icon * 1.25).toBeLessThanOrEqual(size.width);
        expect(rows * icon * 1.5).toBeLessThanOrEqual(size.height);
      }
    }
  });

  it('em pé (estreita e alta) vira coluna; deitada fica numa linha só', () => {
    expect(fitBar({ width: 120, height: 700 }, 5).columns).toBe(1);
    expect(fitBar({ width: 600, height: 80 }, 5).columns).toBe(5);
  });

  it('respeita o mínimo e o máximo, e aceita a barra vazia', () => {
    expect(fitBar({ width: 120, height: 70 }, 60)).toMatchObject({ icon: 16, scroll: true });
    expect(fitBar({ width: 320, height: 80 }, 5).scroll).toBe(false);
    expect(fitBar({ width: 900, height: 900 }, 1).icon).toBe(128);
    expect(fitBar({ width: 300, height: 80 }, 0).columns).toBe(1);
  });
});

describe('fitGrid', () => {
  it('cresce com o card e cabe, com ou sem nomes', () => {
    const small = fitGrid({ width: 300, height: 220 }, 8, true);
    const big = fitGrid({ width: 700, height: 500 }, 8, true);
    expect(big.icon).toBeGreaterThan(small.icon);
    expect(fitGrid({ width: 300, height: 220 }, 8, false).icon).toBeGreaterThanOrEqual(small.icon);
  });

  it('muitos itens: para no mínimo de 32 e usa as colunas que couberem', () => {
    const fit = fitGrid({ width: 300, height: 220 }, 60, true);
    expect(fit.icon).toBe(32);
    expect(fit.columns).toBeGreaterThan(2);
  });
});
