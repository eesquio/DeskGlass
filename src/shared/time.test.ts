import { describe, expect, it } from 'vitest';
import { msUntilNext } from './time';

describe('msUntilNext', () => {
  it('alinha ao início do próximo segundo', () => {
    expect(msUntilNext(1_000_250, 'second')).toBe(750);
  });

  it('em cima da virada espera um segundo inteiro', () => {
    expect(msUntilNext(5_000, 'second')).toBe(1000);
  });

  it('alinha ao início do próximo minuto', () => {
    expect(msUntilNext(Date.UTC(2026, 11, 10, 16, 5, 42, 100), 'minute')).toBe(17_900);
  });
});
