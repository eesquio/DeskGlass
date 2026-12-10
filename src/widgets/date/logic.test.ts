import { describe, expect, it } from 'vitest';
import { buildMonthGrid, capitalize, formatDateText, isoWeekNumber } from './logic';

describe('isoWeekNumber', () => {
  it('1º de janeiro de 2026 (quinta) está na semana 1', () => {
    expect(isoWeekNumber(new Date(2026, 0, 1))).toBe(1);
  });

  it('1º de janeiro de 2027 (sexta) ainda é a semana 53 de 2026', () => {
    expect(isoWeekNumber(new Date(2027, 0, 1))).toBe(53);
  });

  it('30 de dezembro de 2024 (segunda) já é a semana 1 de 2025', () => {
    expect(isoWeekNumber(new Date(2024, 11, 30))).toBe(1);
  });

  it('10 de dezembro de 2026 é a semana 50', () => {
    expect(isoWeekNumber(new Date(2026, 11, 10, 23, 59))).toBe(50);
  });
});

describe('buildMonthGrid', () => {
  const today = new Date(2026, 11, 10, 15, 0);

  it('dezembro de 2026 começando na segunda tem 5 semanas e o dia 1 na coluna 2', () => {
    const grid = buildMonthGrid(2026, 11, { weekStartsOn: 1, today });
    expect(grid.weeks).toHaveLength(5);
    const first = grid.weeks[0]!.days;
    expect(first[1]).toMatchObject({ day: 1, month: 11, inMonth: true });
    expect(first[0]).toMatchObject({ day: 30, month: 10, inMonth: false });
    expect(grid.weekdayLabels).toEqual(['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']);
  });

  it('começando no domingo o dia 1 (terça) fica na coluna 3', () => {
    const grid = buildMonthGrid(2026, 11, { weekStartsOn: 0, today });
    expect(grid.weeks[0]!.days[2]).toMatchObject({ day: 1, inMonth: true });
    expect(grid.weekdayLabels[0]).toBe('dom');
  });

  it('agosto de 2026 (dia 1 num sábado) precisa de 6 semanas', () => {
    expect(buildMonthGrid(2026, 7, { weekStartsOn: 1, today }).weeks).toHaveLength(6);
  });

  it('marca hoje e os fins de semana', () => {
    const grid = buildMonthGrid(2026, 11, { weekStartsOn: 1, today });
    const days = grid.weeks.flatMap((w) => w.days);
    expect(days.filter((d) => d.isToday)).toEqual([expect.objectContaining({ day: 10 })]);
    expect(grid.weeks[1]!.days.map((d) => d.isWeekend)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
  });

  it('número da semana ISO de cada linha (também com início no domingo)', () => {
    expect(
      buildMonthGrid(2026, 11, { weekStartsOn: 1, today }).weeks.map((w) => w.weekNumber),
    ).toEqual([49, 50, 51, 52, 53]);
    // Linha de domingo 6/12 a sábado 12/12: a maior parte é a semana 50.
    expect(buildMonthGrid(2026, 11, { weekStartsOn: 0, today }).weeks[1]!.weekNumber).toBe(50);
  });
});

describe('formatDateText', () => {
  const thursday = new Date(2026, 11, 10, 9, 30);

  it('data completa', () => {
    expect(formatDateText(thursday, 'full')).toEqual({
      primary: 'quinta-feira, 10 de dezembro de 2026',
    });
  });

  it('dia da semana com a data abaixo', () => {
    expect(formatDateText(thursday, 'weekday')).toEqual({
      primary: 'quinta-feira',
      secondary: '10 de dezembro de 2026',
    });
  });

  it('dia do mês em destaque com o dia da semana', () => {
    expect(formatDateText(thursday, 'day-week')).toEqual({
      primary: '10',
      secondary: 'quinta-feira',
    });
  });

  it('sábado e domingo não levam "-feira"', () => {
    expect(formatDateText(new Date(2026, 11, 12), 'weekday').primary).toBe('sábado');
    expect(formatDateText(new Date(2026, 11, 13), 'weekday').primary).toBe('domingo');
  });
});

describe('capitalize', () => {
  it('só a primeira letra vira maiúscula', () => {
    expect(capitalize('quinta-feira, 10 de dezembro')).toBe('Quinta-feira, 10 de dezembro');
    expect(capitalize('')).toBe('');
  });
});
