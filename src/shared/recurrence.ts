/**
 * Datas de lembretes e eventos em horário local ("parede"), com repetição. Tudo puro e com o
 * fuso explícito, para os testes cobrirem horário de verão de qualquer lugar.
 */

export const REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'] as const;
export type Repeat = (typeof REPEATS)[number];

export interface WallDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const DAY_MS = 86_400_000;
const WALL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "AAAA-MM-DDTHH:MM" (formato do `<input type="datetime-local">`) → partes; null se não existe. */
export function parseWall(text: string): WallDateTime | null {
  const m = WALL_RE.exec(text);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  if (hour > 23 || minute > 59) return null;
  return { year, month, day, hour, minute };
}

export function formatWall(w: WallDateTime): string {
  return `${w.year}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}`;
}

export function systemTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function zoneParts(ms: number, timeZone: string): WallDateTime & { second: number } {
  let fmt = formatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, fmt);
  }
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(fmt.formatToParts(ms).find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

export function instantToWall(ms: number, timeZone: string): WallDateTime {
  const { year, month, day, hour, minute } = zoneParts(ms, timeZone);
  return { year, month, day, hour, minute };
}

/** Diferença (ms) entre a hora local do fuso e UTC no instante dado. */
function offsetAt(ms: number, timeZone: string): number {
  const p = zoneParts(ms, timeZone);
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return local - Math.floor(ms / 1000) * 1000;
}

const sameWall = (a: WallDateTime, b: WallDateTime) =>
  a.year === b.year &&
  a.month === b.month &&
  a.day === b.day &&
  a.hour === b.hour &&
  a.minute === b.minute;

/**
 * Hora local → instante. Hora que acontece duas vezes (o relógio atrasa): a primeira.
 * Hora que não existe (o relógio adianta): avança junto com o relógio (02:30 → 03:30).
 */
export function wallToInstant(w: WallDateTime, timeZone: string): number {
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  // Um fuso muda de deslocamento no máximo uma vez num intervalo de 48 h.
  const before = offsetAt(asUtc - DAY_MS, timeZone);
  const offsets = new Set([before, offsetAt(asUtc, timeZone), offsetAt(asUtc + DAY_MS, timeZone)]);
  const valid = [...offsets]
    .map((offset) => asUtc - offset)
    .filter((t) => sameWall(instantToWall(t, timeZone), w));
  return valid.length > 0 ? Math.min(...valid) : asUtc - before;
}

export function daysBetween(a: WallDateTime, b: WallDateTime): number {
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS,
  );
}

function addDays(w: WallDateTime, days: number): WallDateTime {
  const d = new Date(Date.UTC(w.year, w.month - 1, w.day + days));
  return { ...w, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** A k-ésima ocorrência (0 = a primeira). Mensal e anual partem sempre do dia original. */
function occurrence(first: WallDateTime, repeat: Repeat, k: number): WallDateTime {
  switch (repeat) {
    case 'none':
      return first;
    case 'daily':
      return addDays(first, k);
    case 'weekly':
      return addDays(first, 7 * k);
    case 'monthly': {
      const total = first.month - 1 + k;
      const year = first.year + Math.floor(total / 12);
      const month = (total % 12) + 1;
      return { ...first, year, month, day: Math.min(first.day, daysInMonth(year, month)) };
    }
    case 'yearly': {
      const year = first.year + k;
      return { ...first, year, day: Math.min(first.day, daysInMonth(year, first.month)) };
    }
  }
}

/** Primeira ocorrência estritamente depois de `after` (ms), ou null se não houver. */
export function nextOccurrence(
  firstAt: string,
  repeat: Repeat,
  after: number,
  timeZone: string,
): number | null {
  const first = parseWall(firstAt);
  if (!first) return null;
  const firstMs = wallToInstant(first, timeZone);
  if (repeat === 'none') return firstMs > after ? firstMs : null;

  // Estimativa de onde começar (um pouco antes; o laço acerta), para não varrer anos.
  let k = 0;
  if (after >= firstMs) {
    const now = instantToWall(after, timeZone);
    const days = daysBetween(first, now);
    const months = (now.year - first.year) * 12 + (now.month - first.month);
    const estimate = {
      daily: days,
      weekly: Math.floor(days / 7),
      monthly: months,
      yearly: now.year - first.year,
    }[repeat];
    k = Math.max(0, estimate - 1);
  }
  for (let i = 0; i < 400; i++, k++) {
    const t = wallToInstant(occurrence(first, repeat, k), timeZone);
    if (t > after) return t;
  }
  return null;
}

/** "Era para 09:00", "Era para 09:00 de ontem", "Era para 09:00 de 07/12". */
export function lateNotice(at: number, now: number, timeZone: string): string {
  const a = instantToWall(at, timeZone);
  const time = `${pad(a.hour)}:${pad(a.minute)}`;
  const days = daysBetween(a, instantToWall(now, timeZone));
  if (days <= 0) return `Era para ${time}`;
  if (days === 1) return `Era para ${time} de ontem`;
  return `Era para ${time} de ${pad(a.day)}/${pad(a.month)}`;
}

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_EVERY = [
  'Todo domingo',
  'Toda segunda-feira',
  'Toda terça-feira',
  'Toda quarta-feira',
  'Toda quinta-feira',
  'Toda sexta-feira',
  'Todo sábado',
];

const weekday = (w: WallDateTime) => new Date(Date.UTC(w.year, w.month - 1, w.day)).getUTCDay();

/** "Hoje, 18:00", "Amanhã, 09:00", "Seg 14/12, 14:30", "24/12, 20:00", "12/01/2027, 14:30". */
export function relativeWhen(ms: number, now: number, timeZone: string): string {
  const w = instantToWall(ms, timeZone);
  const today = instantToWall(now, timeZone);
  const time = `${pad(w.hour)}:${pad(w.minute)}`;
  const days = daysBetween(today, w);
  if (days === 0) return `Hoje, ${time}`;
  if (days === 1) return `Amanhã, ${time}`;
  if (days === -1) return `Ontem, ${time}`;
  const date = `${pad(w.day)}/${pad(w.month)}`;
  if (days > 1 && days < 7) return `${WEEKDAYS_SHORT[weekday(w)]} ${date}, ${time}`;
  if (w.year === today.year) return `${date}, ${time}`;
  return `${date}/${w.year}, ${time}`;
}

/** "Uma vez", "Todo dia", "Toda sexta-feira", "Todo dia 31", "Todo ano em 29/02". */
export function repeatLabel(repeat: Repeat, firstAt: string): string {
  const first = parseWall(firstAt);
  switch (repeat) {
    case 'none':
      return 'Uma vez';
    case 'daily':
      return 'Todo dia';
    case 'weekly':
      return first ? WEEKDAYS_EVERY[weekday(first)]! : 'Toda semana';
    case 'monthly':
      return first ? `Todo dia ${first.day}` : 'Todo mês';
    case 'yearly':
      return first ? `Todo ano em ${pad(first.day)}/${pad(first.month)}` : 'Todo ano';
  }
}
