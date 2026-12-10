export const WEEKDAYS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

export const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const DAY_MS = 86_400_000;

/** Semana ISO 8601 (semanas começam na segunda; a semana 1 contém a primeira quinta do ano). */
export function isoWeekNumber(date: Date): number {
  // Trabalha em UTC sobre a data local para não sofrer com horário de verão.
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - weekday); // quinta-feira da mesma semana
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / DAY_MS + 1) / 7);
}

export interface GridDay {
  year: number;
  /** 0–11 */
  month: number;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
}

export interface GridWeek {
  weekNumber: number;
  days: GridDay[];
}

export interface MonthGrid {
  year: number;
  month: number;
  weekdayLabels: string[];
  weeks: GridWeek[];
}

/** Grade do mês em semanas completas (com dias dos meses vizinhos nas pontas). */
export function buildMonthGrid(
  year: number,
  month: number,
  opts: { weekStartsOn: 0 | 1; today: Date },
): MonthGrid {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - opts.weekStartsOn + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((lead + daysInMonth) / 7);
  const today = opts.today;

  const weeks: GridWeek[] = [];
  for (let w = 0; w < weekCount; w++) {
    const days: GridDay[] = [];
    for (let i = 0; i < 7; i++) {
      // O construtor de Date normaliza dias fora do mês (0, -1, 32...).
      const d = new Date(year, month, 1 - lead + w * 7 + i);
      days.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        day: d.getDate(),
        inMonth: d.getMonth() === month,
        isToday:
          d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth() &&
          d.getDate() === today.getDate(),
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
      });
    }
    // A quinta-feira da linha define a semana ISO (vale também para linhas de domingo a sábado).
    const thursday = days[(4 - opts.weekStartsOn + 7) % 7]!;
    weeks.push({
      weekNumber: isoWeekNumber(new Date(thursday.year, thursday.month, thursday.day)),
      days,
    });
  }

  const weekdayLabels = Array.from(
    { length: 7 },
    (_, i) => WEEKDAYS_SHORT[(i + opts.weekStartsOn) % 7]!,
  );
  return { year, month, weekdayLabels, weeks };
}

export type DateTextMode = 'weekday' | 'day-week' | 'full';

/** Textos de data em pt-BR (minúsculos, como na escrita corrente; a interface capitaliza). */
export function formatDateText(
  date: Date,
  mode: DateTextMode,
): { primary: string; secondary?: string } {
  const weekday = WEEKDAYS[date.getDay()]!;
  const long = `${date.getDate()} de ${MONTHS[date.getMonth()]!} de ${date.getFullYear()}`;
  switch (mode) {
    case 'weekday':
      return { primary: weekday, secondary: long };
    case 'day-week':
      return { primary: String(date.getDate()), secondary: weekday };
    case 'full':
      return { primary: `${weekday}, ${long}` };
  }
}

/** Primeira letra maiúscula (nomes de dias e meses são minúsculos em pt-BR). */
export const capitalize = (text: string): string =>
  text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1);
