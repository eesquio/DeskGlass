import { describe, expect, it } from 'vitest';
import { solarElevation } from './sun';

describe('solarElevation', () => {
  it('Greenwich ao meio-dia UTC no equinócio fica perto de 90° − latitude', () => {
    const elevation = solarElevation(new Date('2026-03-20T12:00:00Z'), 51.48, 0);
    expect(elevation).toBeGreaterThan(37.5);
    expect(elevation).toBeLessThan(39.5);
  });

  it('à meia-noite o sol está abaixo do horizonte', () => {
    expect(solarElevation(new Date('2026-03-20T00:00:00Z'), 51.48, 0)).toBeLessThan(0);
  });

  it('em Tóquio às 12h locais de dezembro o sol está alto; às 22h, abaixo', () => {
    expect(solarElevation(new Date('2026-12-10T03:00:00Z'), 35.69, 139.69)).toBeGreaterThan(25);
    expect(solarElevation(new Date('2026-12-10T13:00:00Z'), 35.69, 139.69)).toBeLessThan(0);
  });
});
