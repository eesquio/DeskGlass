import { describe, expect, it } from 'vitest';
import {
  formatWall,
  relativeWhen,
  repeatLabel,
  instantToWall,
  lateNotice,
  nextOccurrence,
  parseWall,
  wallToInstant,
} from './recurrence';

const NY = 'America/New_York';
const SP = 'America/Sao_Paulo';
const utc = (s: string) => Date.parse(s);
const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString().slice(0, 16));

describe('parseWall / formatWall', () => {
  it('aceita só datas e horas que existem no calendário', () => {
    expect(parseWall('2026-12-10T08:05')).toEqual({
      year: 2026,
      month: 12,
      day: 10,
      hour: 8,
      minute: 5,
    });
    expect(parseWall('2026-02-30T10:00')).toBeNull();
    expect(parseWall('2026-12-10T24:00')).toBeNull();
    expect(parseWall('10/12/2026 08:00')).toBeNull();
    expect(formatWall({ year: 2026, month: 3, day: 8, hour: 9, minute: 0 })).toBe(
      '2026-03-08T09:00',
    );
  });
});

describe('wallToInstant / instantToWall', () => {
  it('Nova York: horário normal, de verão e a hora que não existe', () => {
    const w = (s: string) => parseWall(s)!;
    expect(iso(wallToInstant(w('2026-03-08T01:30'), NY))).toBe('2026-03-08T06:30');
    // 02:30 não existe no dia em que o relógio adianta: vira 03:30 (EDT).
    expect(iso(wallToInstant(w('2026-03-08T02:30'), NY))).toBe('2026-03-08T07:30');
    expect(iso(wallToInstant(w('2026-03-08T03:30'), NY))).toBe('2026-03-08T07:30');
    // 01:30 acontece duas vezes quando o relógio atrasa: vale a primeira.
    expect(iso(wallToInstant(w('2026-11-01T01:30'), NY))).toBe('2026-11-01T05:30');
    expect(instantToWall(utc('2026-03-08T07:30Z'), NY)).toEqual(w('2026-03-08T03:30'));
  });
});

describe('nextOccurrence', () => {
  it('diária mantém o horário local na virada do horário de verão', () => {
    const first = '2026-03-07T09:00';
    expect(iso(nextOccurrence(first, 'daily', utc('2026-03-07T14:00Z'), NY))).toBe(
      '2026-03-08T13:00',
    );
    expect(iso(nextOccurrence(first, 'daily', utc('2026-03-06T00:00Z'), NY))).toBe(
      '2026-03-07T14:00',
    );
  });

  it('é estritamente depois do instante dado', () => {
    const at = utc('2026-12-10T11:00Z'); // 08:00 em São Paulo
    expect(iso(nextOccurrence('2026-12-10T08:00', 'daily', at - 1, SP))).toBe('2026-12-10T11:00');
    expect(iso(nextOccurrence('2026-12-10T08:00', 'daily', at, SP))).toBe('2026-12-11T11:00');
  });

  it('semanal', () => {
    expect(iso(nextOccurrence('2026-12-10T08:00', 'weekly', utc('2026-12-10T15:00Z'), SP))).toBe(
      '2026-12-17T11:00',
    );
  });

  it('mensal no dia 31: último dia dos meses curtos, sem perder o dia original', () => {
    const first = '2026-01-31T10:00';
    expect(iso(nextOccurrence(first, 'monthly', utc('2026-02-01T00:00Z'), SP))).toBe(
      '2026-02-28T13:00',
    );
    expect(iso(nextOccurrence(first, 'monthly', utc('2026-02-28T13:00Z'), SP))).toBe(
      '2026-03-31T13:00',
    );
    expect(iso(nextOccurrence(first, 'monthly', utc('2026-04-01T00:00Z'), SP))).toBe(
      '2026-04-30T13:00',
    );
  });

  it('anual em 29/2: 28/2 nos anos não bissextos, 29/2 nos bissextos', () => {
    const first = '2024-02-29T09:00';
    expect(iso(nextOccurrence(first, 'yearly', utc('2025-01-01T00:00Z'), SP))).toBe(
      '2025-02-28T12:00',
    );
    expect(iso(nextOccurrence(first, 'yearly', utc('2025-03-01T00:00Z'), SP))).toBe(
      '2026-02-28T12:00',
    );
    expect(iso(nextOccurrence(first, 'yearly', utc('2027-03-01T00:00Z'), SP))).toBe(
      '2028-02-29T12:00',
    );
  });

  it('sem repetição: só a primeira, e nada depois dela', () => {
    expect(iso(nextOccurrence('2026-12-24T20:00', 'none', utc('2026-12-10T00:00Z'), SP))).toBe(
      '2026-12-24T23:00',
    );
    expect(nextOccurrence('2026-12-24T20:00', 'none', utc('2026-12-25T00:00Z'), SP)).toBeNull();
  });

  it('começo muito antigo não faz laço longo e acerta a data', () => {
    expect(iso(nextOccurrence('2000-01-01T07:00', 'daily', utc('2026-12-10T12:00Z'), SP))).toBe(
      '2026-12-11T10:00',
    );
    expect(iso(nextOccurrence('1990-05-15T07:00', 'yearly', utc('2026-12-10T12:00Z'), SP))).toBe(
      '2027-05-15T10:00',
    );
  });

  it('texto inválido não tem ocorrência', () => {
    expect(nextOccurrence('ontem', 'daily', 0, SP)).toBeNull();
  });
});

describe('lateNotice', () => {
  const now = utc('2026-12-10T15:00Z'); // 12:00 em São Paulo
  it('diz para quando era o aviso', () => {
    expect(lateNotice(utc('2026-12-10T12:00Z'), now, SP)).toBe('Era para 09:00');
    expect(lateNotice(utc('2026-12-09T12:00Z'), now, SP)).toBe('Era para 09:00 de ontem');
    expect(lateNotice(utc('2026-12-07T12:00Z'), now, SP)).toBe('Era para 09:00 de 07/12');
  });
});

describe('relativeWhen / repeatLabel', () => {
  const now = utc('2026-12-10T15:00Z'); // quinta, 12:00 em São Paulo
  it('hoje, amanhã, dia da semana, data e ano', () => {
    expect(relativeWhen(utc('2026-12-10T21:00Z'), now, SP)).toBe('Hoje, 18:00');
    expect(relativeWhen(utc('2026-12-11T12:00Z'), now, SP)).toBe('Amanhã, 09:00');
    expect(relativeWhen(utc('2026-12-09T12:00Z'), now, SP)).toBe('Ontem, 09:00');
    expect(relativeWhen(utc('2026-12-14T17:30Z'), now, SP)).toBe('Seg 14/12, 14:30');
    expect(relativeWhen(utc('2026-12-24T23:00Z'), now, SP)).toBe('24/12, 20:00');
    expect(relativeWhen(utc('2027-01-12T17:30Z'), now, SP)).toBe('12/01/2027, 14:30');
  });

  it('descreve a repetição a partir da primeira data', () => {
    expect(repeatLabel('none', '2026-12-11T09:00')).toBe('Uma vez');
    expect(repeatLabel('daily', '2026-12-11T09:00')).toBe('Todo dia');
    expect(repeatLabel('weekly', '2026-12-11T09:00')).toBe('Toda sexta-feira');
    expect(repeatLabel('weekly', '2026-12-13T09:00')).toBe('Todo domingo');
    expect(repeatLabel('monthly', '2026-01-31T09:00')).toBe('Todo dia 31');
    expect(repeatLabel('yearly', '2024-02-29T09:00')).toBe('Todo ano em 29/02');
  });
});
