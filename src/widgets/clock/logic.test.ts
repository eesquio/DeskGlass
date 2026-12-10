import { describe, expect, it } from 'vitest';
import { analogAngles, formatClock } from './logic';

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 10, h, m, s);

describe('formatClock', () => {
  it('24h com zero à esquerda e sem segundos', () => {
    expect(formatClock(at(9, 5, 3), { hour12: false, seconds: false })).toEqual({
      hours: '09',
      minutes: '05',
    });
  });

  it('24h com segundos', () => {
    expect(formatClock(at(21, 45, 7), { hour12: false, seconds: true })).toEqual({
      hours: '21',
      minutes: '45',
      seconds: '07',
    });
  });

  it('12h: meia-noite e cinco é 12:05 AM', () => {
    expect(formatClock(at(0, 5), { hour12: true, seconds: false })).toEqual({
      hours: '12',
      minutes: '05',
      period: 'AM',
    });
  });

  it('12h: 13:07 é 1:07 PM, sem zero à esquerda', () => {
    expect(formatClock(at(13, 7), { hour12: true, seconds: false })).toEqual({
      hours: '1',
      minutes: '07',
      period: 'PM',
    });
  });

  it('12h: meio-dia e meia é 12:30 PM', () => {
    expect(formatClock(at(12, 30), { hour12: true, seconds: false }).period).toBe('PM');
  });
});

describe('analogAngles', () => {
  it('3 horas em ponto', () => {
    expect(analogAngles(at(3, 0))).toEqual({ hour: 90, minute: 0, second: 0 });
  });

  it('6:30 deixa o ponteiro das horas entre o 6 e o 7', () => {
    expect(analogAngles(at(6, 30))).toEqual({ hour: 195, minute: 180, second: 0 });
  });

  it('ponteiros avançam com os segundos', () => {
    const a = analogAngles(at(15, 0, 30));
    expect(a.second).toBe(180);
    expect(a.minute).toBe(3);
    expect(a.hour).toBe(90.25);
  });
});
