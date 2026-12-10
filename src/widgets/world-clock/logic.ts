import { SUNRISE_ELEVATION, solarElevation } from '@shared/sun';

/** Lógica pura do Relógio mundial: hora em outro fuso, diferença, dia relativo, dia/noite. */

export interface ZonedTime {
  hours: string;
  minutes: string;
  period: '' | 'AM' | 'PM';
  /** Hora (0–23) e minuto numéricos, para os ponteiros. */
  hour24: number;
  minute: number;
  /** Dia no fuso em relação ao dia local (−1 ontem, 1 amanhã). */
  dayOffset: -1 | 0 | 1;
  /** Diferença do fuso para o horário local, em minutos. */
  offsetMinutes: number;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Data e hora "de parede" no fuso. */
function wallClock(date: Date, timeZone: string) {
  const parts: Record<string, number> = {};
  for (const p of formatter(timeZone).formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return {
    year: parts['year'] ?? 1970,
    month: parts['month'] ?? 1,
    day: parts['day'] ?? 1,
    hour: parts['hour'] ?? 0,
    minute: parts['minute'] ?? 0,
    second: parts['second'] ?? 0,
  };
}

/** Deslocamento do fuso em relação ao UTC, em minutos, no instante dado. */
export function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const w = wallClock(date, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  const instant = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - instant) / 60_000);
}

export function zonedTime(
  date: Date,
  timeZone: string,
  localZone: string,
  hour12: boolean,
): ZonedTime {
  const w = wallClock(date, timeZone);
  const l = wallClock(date, localZone);
  const days =
    (Date.UTC(w.year, w.month - 1, w.day) - Date.UTC(l.year, l.month - 1, l.day)) / 86_400_000;
  const dayOffset = (days > 0 ? 1 : days < 0 ? -1 : 0) as -1 | 0 | 1;
  const pad = (v: number) => String(v).padStart(2, '0');
  return {
    hours: hour12 ? String(w.hour % 12 === 0 ? 12 : w.hour % 12) : pad(w.hour),
    minutes: pad(w.minute),
    period: hour12 ? (w.hour < 12 ? 'AM' : 'PM') : '',
    hour24: w.hour,
    minute: w.minute,
    dayOffset,
    offsetMinutes: zoneOffsetMinutes(date, timeZone) - zoneOffsetMinutes(date, localZone),
  };
}

/** "+5 h", "−3 h", "+5h30", "mesmo horário". */
export function offsetLabel(diffMinutes: number): string {
  if (diffMinutes === 0) return 'mesmo horário';
  const sign = diffMinutes > 0 ? '+' : '−';
  const abs = Math.abs(diffMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `${sign}${h} h` : `${sign}${h}h${String(m).padStart(2, '0')}`;
}

export function dayLabel(dayOffset: number): string {
  if (dayOffset > 0) return 'amanhã';
  if (dayOffset < 0) return 'ontem';
  return '';
}

/** Com coordenadas, usa a posição do sol; sem elas, dia das 6h às 18h no fuso. */
export function isDaytime(date: Date, timeZone: string, coords?: Coordinates | null): boolean {
  if (coords) return solarElevation(date, coords.latitude, coords.longitude) > SUNRISE_ELEVATION;
  const { hour } = wallClock(date, timeZone);
  return hour >= 6 && hour < 18;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "America/New_York" → "New York". */
export function zoneCityName(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replaceAll('_', ' ');
}

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replaceAll('_', ' ').trim();

/** Busca offline nos fusos IANA (quando não há conexão para buscar cidades). */
export function searchTimeZones(query: string, zones: readonly string[], limit = 8): string[] {
  const q = normalize(query);
  if (!q) return [];
  return zones.filter((z) => normalize(z).includes(q)).slice(0, limit);
}

/** Ângulos dos ponteiros (graus, 0 = 12h). */
export function handAngles(hour24: number, minute: number): { hour: number; minute: number } {
  return { hour: ((hour24 % 12) + minute / 60) * 30, minute: minute * 6 };
}
