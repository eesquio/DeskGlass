import { z } from 'zod';
import {
  daysBetween,
  daysInMonth,
  instantToWall,
  parseWall,
  wallToInstant,
  type WallDateTime,
} from '@shared/recurrence';
import type { DataContext } from '../data';

export const MAX_EVENTS = 100;
export const MAX_EVENT_NAME = 80;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

/** "AAAA-MM-DD" que existe no calendário. */
export function isValidDate(date: string): boolean {
  return DATE_RE.test(date) && parseWall(`${date}T00:00`) !== null;
}

const eventId = z.string().min(1).max(64);
const fields = {
  name: z
    .string()
    .max(MAX_EVENT_NAME)
    .refine((s) => s.trim() !== '', 'Dê um nome ao evento'),
  date: z.string().refine(isValidDate, 'Data inválida'),
  /** Hora opcional ("" = o dia todo). */
  time: z
    .string()
    .refine((t) => t === '' || (TIME_RE.test(t) && parseWall(`2000-01-01T${t}`) !== null)),
  /** Repete todo ano (aniversários): conta até a próxima data. */
  yearly: z.boolean(),
};

export const countdownEventSchema = z.object({ id: eventId, ...fields });
export type CountdownEvent = z.infer<typeof countdownEventSchema>;

export const countdownContentSchema = z.object({
  events: z.array(countdownEventSchema).max(MAX_EVENTS),
});
export type CountdownContent = z.infer<typeof countdownContentSchema>;

export const countdownOpSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add'), ...fields }),
  z.object({ type: z.literal('update'), id: eventId, ...fields }),
  z.object({ type: z.literal('remove'), id: eventId }),
]);
export type CountdownOp = z.infer<typeof countdownOpSchema>;

export function emptyCountdown(): CountdownContent {
  return { events: [] };
}

export function applyCountdownOp(
  content: CountdownContent,
  op: CountdownOp,
  ctx: DataContext,
): CountdownContent {
  switch (op.type) {
    case 'add': {
      if (content.events.length >= MAX_EVENTS) return content;
      const { type: _type, ...data } = op;
      return { events: [...content.events, { id: ctx.newId(), ...data, name: op.name.trim() }] };
    }
    case 'update': {
      if (!content.events.some((e) => e.id === op.id)) return content;
      const { type: _type, ...data } = op;
      return {
        events: content.events.map((e) => (e.id === op.id ? { ...data, name: op.name.trim() } : e)),
      };
    }
    case 'remove':
      if (!content.events.some((e) => e.id === op.id)) return content;
      return { events: content.events.filter((e) => e.id !== op.id) };
  }
}

export function describeCountdown(content: CountdownContent): string | null {
  const count = content.events.length;
  if (count === 0) return null;
  return count === 1 ? '1 evento' : `${count} eventos`;
}

export interface CountdownState {
  status: 'future' | 'today' | 'past';
  /** Dias de calendário até a data (ou desde ela, se passou). */
  days: number;
  /** Data considerada ("AAAA-MM-DD"): a do evento ou a do próximo aniversário. */
  date: string;
  /** Com hora: quanto falta (negativo se a hora de hoje já passou). Sem hora: null. */
  remainingMs: number | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
const dateText = (w: WallDateTime) => `${w.year}-${pad(w.month)}-${pad(w.day)}`;

function wallOf(date: string, time: string): WallDateTime {
  return parseWall(`${date}T${time || '00:00'}`)!;
}

export function countdown(event: CountdownEvent, now: number, timeZone: string): CountdownState {
  const today = instantToWall(now, timeZone);
  let target = wallOf(event.date, event.time);
  if (event.yearly) {
    // Aniversário deste ano (29/2 vira 28/2 nos anos comuns); se já passou, o do ano que vem.
    const original = target;
    const inYear = (year: number): WallDateTime => ({
      ...original,
      year,
      day: Math.min(original.day, daysInMonth(year, original.month)),
    });
    target = inYear(Math.max(today.year, original.year));
    if (daysBetween(today, target) < 0) target = inYear(target.year + 1);
  }
  const days = daysBetween(today, target);
  const remainingMs = event.time ? wallToInstant(target, timeZone) - now : null;
  const status = days > 0 ? 'future' : days === 0 ? 'today' : 'past';
  return { status, days: Math.abs(days), date: dateText(target), remainingMs };
}

const RANK = { today: 0, future: 1, past: 2 } as const;

/** Hoje primeiro, depois os próximos (mais perto primeiro), os que passaram no fim. */
export function sortEvents(
  content: CountdownContent,
  now: number,
  timeZone: string,
): { event: CountdownEvent; state: CountdownState }[] {
  return content.events
    .map((event) => ({ event, state: countdown(event, now, timeZone) }))
    .sort(
      (a, b) =>
        RANK[a.state.status] - RANK[b.state.status] ||
        a.state.days - b.state.days ||
        (a.event.time || '').localeCompare(b.event.time || ''),
    );
}

/** "5 h 20 min", "8 h", "45 min" (arredonda para cima: "1 min" até chegar a hora). */
function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 60_000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** O número grande do card e a unidade embaixo dele. */
export function countdownDisplay(
  state: CountdownState,
  time: string,
): { value: string; unit: string } {
  const remaining = state.remainingMs;
  switch (state.status) {
    case 'future':
      if (remaining !== null && remaining < 24 * 3_600_000) {
        return { value: formatRemaining(remaining), unit: 'faltam' };
      }
      return { value: String(state.days), unit: state.days === 1 ? 'dia' : 'dias' };
    case 'today':
      if (remaining !== null && remaining > 0) {
        return { value: formatRemaining(remaining), unit: `hoje às ${time}` };
      }
      return { value: 'Hoje', unit: time ? `às ${time}` : '' };
    case 'past':
      return { value: 'Já passou', unit: state.days === 1 ? 'ontem' : `há ${state.days} dias` };
  }
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "Qui 24/12", "Qui 24/12, 20:00", "Ter 05/01/2027". */
export function eventDateLabel(date: string, time: string, currentYear: number): string {
  const w = wallOf(date, '');
  const weekday = WEEKDAYS[new Date(Date.UTC(w.year, w.month - 1, w.day)).getUTCDay()];
  const year = w.year === currentYear ? '' : `/${w.year}`;
  return `${weekday} ${pad(w.day)}/${pad(w.month)}${year}${time ? `, ${time}` : ''}`;
}
