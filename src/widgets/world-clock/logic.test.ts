import { describe, expect, it } from 'vitest';
import {
  dayLabel,
  handAngles,
  isDaytime,
  isValidTimeZone,
  offsetLabel,
  searchTimeZones,
  zoneCityName,
  zonedTime,
} from './logic';

const SP = 'America/Sao_Paulo';

describe('zonedTime', () => {
  it('Nova York na mudança para o horário de verão (8/3/2026)', () => {
    const before = zonedTime(new Date('2026-03-08T06:30:00Z'), 'America/New_York', SP, false);
    expect([before.hours, before.minutes]).toEqual(['01', '30']);
    expect(before.offsetMinutes).toBe(-120); // UTC−5 contra UTC−3
    const after = zonedTime(new Date('2026-03-08T07:30:00Z'), 'America/New_York', SP, false);
    expect([after.hours, after.minutes]).toEqual(['03', '30']);
    expect(after.offsetMinutes).toBe(-60); // UTC−4
  });

  it('Tóquio às 20h de 10/12 em São Paulo já é 8h de amanhã', () => {
    const t = zonedTime(new Date('2026-12-10T23:00:00Z'), 'Asia/Tokyo', SP, false);
    expect([t.hours, t.minutes]).toEqual(['08', '00']);
    expect(t.dayOffset).toBe(1);
    expect(t.offsetMinutes).toBe(12 * 60);
  });

  it('Honolulu à 1h de 11/12 em São Paulo ainda é ontem', () => {
    const t = zonedTime(new Date('2026-12-11T04:00:00Z'), 'Pacific/Honolulu', SP, false);
    expect(t.dayOffset).toBe(-1);
    expect(t.hours).toBe('18');
  });

  it('formato de 12 horas', () => {
    const t = zonedTime(new Date('2026-12-10T23:00:00Z'), 'Asia/Tokyo', SP, true);
    expect([t.hours, t.minutes, t.period]).toEqual(['8', '00', 'AM']);
    const midnight = zonedTime(new Date('2026-12-10T03:00:00Z'), SP, SP, true);
    expect([midnight.hours, midnight.period]).toEqual(['12', 'AM']);
  });
});

describe('rótulos', () => {
  it('diferença de horário', () => {
    expect(offsetLabel(0)).toBe('mesmo horário');
    expect(offsetLabel(300)).toBe('+5 h');
    expect(offsetLabel(-180)).toBe('−3 h');
    expect(offsetLabel(330)).toBe('+5h30');
    expect(offsetLabel(-570)).toBe('−9h30');
  });

  it('dia relativo', () => {
    expect(dayLabel(1)).toBe('amanhã');
    expect(dayLabel(-1)).toBe('ontem');
    expect(dayLabel(0)).toBe('');
  });

  it('nome da cidade a partir do fuso', () => {
    expect(zoneCityName('America/New_York')).toBe('New York');
    expect(zoneCityName('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(zoneCityName('UTC')).toBe('UTC');
  });
});

describe('isDaytime', () => {
  it('com coordenadas usa a posição do sol', () => {
    const tokyo = { latitude: 35.69, longitude: 139.69 };
    expect(isDaytime(new Date('2026-12-10T03:00:00Z'), 'Asia/Tokyo', tokyo)).toBe(true);
    expect(isDaytime(new Date('2026-12-10T13:00:00Z'), 'Asia/Tokyo', tokyo)).toBe(false);
  });

  it('sem coordenadas considera dia das 6h às 18h no fuso', () => {
    expect(isDaytime(new Date('2026-12-10T15:00:00Z'), SP)).toBe(true); // 12h
    expect(isDaytime(new Date('2026-12-10T08:59:00Z'), SP)).toBe(false); // 5h59
    expect(isDaytime(new Date('2026-12-10T21:00:00Z'), SP)).toBe(false); // 18h
  });
});

describe('fusos', () => {
  it('valida nomes IANA', () => {
    expect(isValidTimeZone('Europe/Lisbon')).toBe(true);
    expect(isValidTimeZone('Marte/Base')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('busca fusos pelo nome, sem acento e com espaço no lugar de _', () => {
    const zones = ['America/Sao_Paulo', 'America/New_York', 'Europe/Lisbon', 'Asia/Tokyo'];
    expect(searchTimeZones('são paulo', zones)).toEqual(['America/Sao_Paulo']);
    expect(searchTimeZones('new y', zones)).toEqual(['America/New_York']);
    expect(searchTimeZones('america', zones)).toEqual(['America/Sao_Paulo', 'America/New_York']);
    expect(searchTimeZones(' ', zones)).toEqual([]);
  });
});

describe('handAngles', () => {
  it('15h30 → ponteiro das horas entre 3 e 4, minutos no 6', () => {
    expect(handAngles(15, 30)).toEqual({ hour: 105, minute: 180 });
  });
});
