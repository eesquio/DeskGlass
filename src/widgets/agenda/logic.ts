import { z } from 'zod';
import {
  daysBetween,
  instantToWall,
  parseWall,
  wallToInstant,
  type WallDateTime,
} from '@shared/recurrence';
import type { DataContext } from '../data';

export const MAX_APPOINTMENTS = 2000;
export const MAX_TITLE = 100;
export const MAX_LOCATION = 100;
export const MAX_NOTES = 500;

const HOUR = 3_600_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

const validDate = (d: string) => DATE_RE.test(d) && parseWall(`${d}T00:00`) !== null;
const validTime = (t: string) =>
  t === '' || (TIME_RE.test(t) && parseWall(`2000-01-01T${t}`) !== null);

const fieldShape = {
  title: z
    .string()
    .max(MAX_TITLE)
    .refine((s) => s.trim() !== '', 'Dê um título ao compromisso'),
  date: z.string().refine(validDate, 'Data inválida'),
  /** "" = o dia todo. */
  start: z.string().refine(validTime),
  /** Opcional; exige início e vem depois dele (no mesmo dia). */
  end: z.string().refine(validTime),
  location: z.string().max(MAX_LOCATION),
  notes: z.string().max(MAX_NOTES),
};

type Fields = { start: string; end: string };
const endAfterStart = (f: Fields) => f.end === '' || (f.start !== '' && f.end > f.start);
const END_MESSAGE = { message: 'O fim precisa de um início e vir depois dele', path: ['end'] };

/**
 * Compromisso. `source` diz de onde veio: hoje só 'local' (cadastrado no DeskGlass); a
 * integração com o Google Calendar acrescenta outra origem sem mudar o resto.
 */
export const appointmentSchema = z
  .object({ id: z.string().min(1).max(64), source: z.literal('local'), ...fieldShape })
  .refine(endAfterStart, END_MESSAGE);
export type Appointment = z.infer<typeof appointmentSchema>;

export const agendaDocSchema = z.object({
  schemaVersion: z.number().int(),
  appointments: z.array(appointmentSchema).max(MAX_APPOINTMENTS),
});
export type AgendaDoc = z.infer<typeof agendaDocSchema>;

export const agendaOpSchema = z.union([
  z.object({ type: z.literal('add'), ...fieldShape }).refine(endAfterStart, END_MESSAGE),
  z
    .object({ type: z.literal('update'), id: z.string().min(1).max(64), ...fieldShape })
    .refine(endAfterStart, END_MESSAGE),
  z.object({ type: z.literal('remove'), id: z.string().min(1).max(64) }),
]);
export type AgendaOp = z.infer<typeof agendaOpSchema>;

export const AGENDA_VERSION = 1;

export function emptyAgenda(): AgendaDoc {
  return { schemaVersion: AGENDA_VERSION, appointments: [] };
}

type Draft = Omit<Appointment, 'id' | 'source'>;

function clean(op: Draft): Draft {
  return {
    title: op.title.trim(),
    date: op.date,
    start: op.start,
    end: op.end,
    location: op.location.trim(),
    notes: op.notes.trim(),
  };
}

export function applyAgendaOp(doc: AgendaDoc, op: AgendaOp, ctx: DataContext): AgendaDoc {
  switch (op.type) {
    case 'add':
      if (doc.appointments.length >= MAX_APPOINTMENTS) return doc;
      return {
        ...doc,
        appointments: [...doc.appointments, { id: ctx.newId(), source: 'local', ...clean(op) }],
      };
    case 'update':
      if (!doc.appointments.some((a) => a.id === op.id)) return doc;
      return {
        ...doc,
        appointments: doc.appointments.map((a) => (a.id === op.id ? { ...a, ...clean(op) } : a)),
      };
    case 'remove':
      if (!doc.appointments.some((a) => a.id === op.id)) return doc;
      return { ...doc, appointments: doc.appointments.filter((a) => a.id !== op.id) };
  }
}

/** Fonte de compromissos (a local hoje; o Google Calendar no futuro). */
export interface CalendarProvider {
  id: string;
  name: string;
  /** Compromissos de um dia ("AAAA-MM-DD"), em qualquer ordem. */
  appointmentsOn(date: string): readonly Appointment[];
}

export function localProvider(doc: AgendaDoc): CalendarProvider {
  return {
    id: 'local',
    name: 'DeskGlass',
    appointmentsOn: (date) => doc.appointments.filter((a) => a.date === date),
  };
}

/** Dia inteiro primeiro (por título), depois por horário. */
function compareAppointments(a: Appointment, b: Appointment): number {
  if (!a.start !== !b.start) return a.start ? 1 : -1;
  return (
    a.start.localeCompare(b.start) ||
    a.end.localeCompare(b.end) ||
    a.title.localeCompare(b.title, 'pt-BR')
  );
}

export type AppointmentStatus = 'allday' | 'past' | 'now' | 'upcoming';

export interface DayView {
  items: { appointment: Appointment; status: AppointmentStatus }[];
  /** Próximo compromisso com horário de hoje (destaque no card). */
  nextId: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
const dateOf = (w: WallDateTime) => `${w.year}-${pad(w.month)}-${pad(w.day)}`;
const wallOf = (date: string, time = '00:00') => parseWall(`${date}T${time}`)!;

export function todayDate(now: number, timeZone: string): string {
  return dateOf(instantToWall(now, timeZone));
}

/**
 * O dia em ordem, com a situação de cada compromisso. Sem hora de fim, conta 1 h para
 * "em andamento".
 */
export function dayView(
  appointments: readonly Appointment[],
  date: string,
  now: number,
  timeZone: string,
): DayView {
  const today = todayDate(now, timeZone);
  const status = (a: Appointment): AppointmentStatus => {
    if (date < today) return 'past';
    if (!a.start) return 'allday';
    if (date > today) return 'upcoming';
    const start = wallToInstant(wallOf(date, a.start), timeZone);
    const end = a.end ? wallToInstant(wallOf(date, a.end), timeZone) : start + HOUR;
    if (now >= end) return 'past';
    return now >= start ? 'now' : 'upcoming';
  };
  const items = [...appointments]
    .sort(compareAppointments)
    .map((appointment) => ({ appointment, status: status(appointment) }));
  const next = date === today ? items.find((i) => i.status === 'upcoming') : undefined;
  return { items, nextId: next?.appointment.id ?? null };
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "Hoje", "Amanhã", "Ontem", "Seg 14/12", "Ter 05/01/2027". */
export function dayTitle(date: string, today: string): string {
  const d = wallOf(date);
  const t = wallOf(today);
  const diff = daysBetween(t, d);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  if (diff === -1) return 'Ontem';
  const weekday = WEEKDAYS[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()];
  const year = d.year === t.year ? '' : `/${d.year}`;
  return `${weekday} ${pad(d.day)}/${pad(d.month)}${year}`;
}

export function shiftDate(date: string, days: number): string {
  const d = wallOf(date);
  const shifted = new Date(Date.UTC(d.year, d.month - 1, d.day + days));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** "14:30" → 14,5. */
export const timeToHours = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;

/** Horas mostradas na linha do tempo: 8 às 20, ampliada para caber todos os compromissos. */
export function timelineRange(appointments: readonly Appointment[]): {
  startHour: number;
  endHour: number;
} {
  let startHour = 8;
  let endHour = 20;
  for (const a of appointments) {
    if (!a.start) continue;
    const start = timeToHours(a.start);
    const end = a.end ? timeToHours(a.end) : start + 1;
    startHour = Math.min(startHour, Math.floor(start));
    endHour = Math.max(endHour, Math.min(24, Math.ceil(end)));
  }
  return { startHour, endHour };
}

/** Para o painel: de hoje em diante em ordem; os anteriores do mais recente ao mais antigo. */
export function splitByToday(
  doc: AgendaDoc,
  today: string,
): { upcoming: Appointment[]; past: Appointment[] } {
  const byDate = (a: Appointment, b: Appointment) =>
    a.date.localeCompare(b.date) || compareAppointments(a, b);
  const upcoming = doc.appointments.filter((a) => a.date >= today).sort(byDate);
  const past = doc.appointments
    .filter((a) => a.date < today)
    .sort((a, b) => b.date.localeCompare(a.date) || compareAppointments(a, b));
  return { upcoming, past };
}

/**
 * Colunas da linha do tempo: compromissos que se sobrepõem ficam lado a lado (cada grupo de
 * sobrepostos divide a largura); sem fim contam 1 h.
 */
export function timelineLanes(
  appointments: readonly Appointment[],
): Map<string, { lane: number; lanes: number }> {
  const timed = appointments
    .filter((a) => a.start)
    .map((a) => ({
      id: a.id,
      start: timeToHours(a.start),
      end: a.end ? timeToHours(a.end) : timeToHours(a.start) + 1,
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const result = new Map<string, { lane: number; lanes: number }>();
  let group: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;
  const close = () => {
    for (const g of group) result.set(g.id, { lane: g.lane, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
  };
  for (const t of timed) {
    if (t.start >= groupEnd) close();
    let lane = laneEnds.findIndex((end) => end <= t.start);
    if (lane < 0) lane = laneEnds.push(t.end) - 1;
    else laneEnds[lane] = t.end;
    group.push({ id: t.id, lane });
    groupEnd = Math.max(groupEnd, t.end);
  }
  close();
  return result;
}
