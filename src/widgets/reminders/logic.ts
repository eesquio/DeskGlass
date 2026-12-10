import { z } from 'zod';
import { REPEATS, formatWall, instantToWall, nextOccurrence, parseWall } from '@shared/recurrence';
import type { AlertContext, DataContext, DueAlert } from '../data';

export const MAX_REMINDERS = 500;
export const MAX_TITLE_LENGTH = 100;
export const MAX_NOTES_LENGTH = 500;

const reminderId = z.string().min(1).max(64);
const title = z
  .string()
  .max(MAX_TITLE_LENGTH)
  .refine((s) => s.trim() !== '', 'Dê um título ao lembrete');
const notes = z.string().max(MAX_NOTES_LENGTH);
/** Primeira ocorrência, em hora local: "AAAA-MM-DDTHH:MM". */
const wallAt = z.string().refine((s) => parseWall(s) !== null, 'Data ou hora inválida');
const repeat = z.enum(REPEATS);

export const reminderSchema = z.object({
  id: reminderId,
  title,
  notes,
  at: wallAt,
  repeat,
  sound: z.boolean(),
  enabled: z.boolean(),
  /**
   * Ocorrências até este instante (ms) já foram tratadas: disparadas, ou anteriores à
   * criação/edição/reativação (essas nunca disparam).
   */
  handledUntil: z.number(),
});
export type Reminder = z.infer<typeof reminderSchema>;

export const remindersDocSchema = z.object({
  schemaVersion: z.number().int(),
  reminders: z.array(reminderSchema).max(MAX_REMINDERS),
});
export type RemindersDoc = z.infer<typeof remindersDocSchema>;

const fields = { title, notes, at: wallAt, repeat, sound: z.boolean() };

export const remindersOpSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add'), ...fields }),
  z.object({ type: z.literal('update'), id: reminderId, ...fields }),
  z.object({ type: z.literal('set-enabled'), id: reminderId, enabled: z.boolean() }),
  z.object({ type: z.literal('remove'), id: reminderId }),
]);
export type RemindersOp = z.infer<typeof remindersOpSchema>;

export const REMINDERS_VERSION = 1;

export function emptyReminders(): RemindersDoc {
  return { schemaVersion: REMINDERS_VERSION, reminders: [] };
}

export function applyRemindersOp(
  doc: RemindersDoc,
  op: RemindersOp,
  ctx: DataContext,
): RemindersDoc {
  const set = (id: string, change: (r: Reminder) => Reminder): RemindersDoc => {
    const current = doc.reminders.find((r) => r.id === id);
    if (!current) return doc;
    const next = change(current);
    return next === current
      ? doc
      : { ...doc, reminders: doc.reminders.map((r) => (r.id === id ? next : r)) };
  };
  switch (op.type) {
    case 'add': {
      if (doc.reminders.length >= MAX_REMINDERS) return doc;
      const created: Reminder = {
        id: ctx.newId(),
        title: op.title.trim(),
        notes: op.notes.trim(),
        at: op.at,
        repeat: op.repeat,
        sound: op.sound,
        enabled: true,
        handledUntil: ctx.now,
      };
      return { ...doc, reminders: [...doc.reminders, created] };
    }
    case 'update':
      return set(op.id, (r) => {
        const when = op.at !== r.at || op.repeat !== r.repeat;
        return {
          ...r,
          title: op.title.trim(),
          notes: op.notes.trim(),
          at: op.at,
          repeat: op.repeat,
          sound: op.sound,
          // Novo horário: o que ficou para trás não dispara.
          handledUntil: when ? ctx.now : r.handledUntil,
        };
      });
    case 'set-enabled':
      return set(op.id, (r) =>
        r.enabled === op.enabled
          ? r
          : { ...r, enabled: op.enabled, handledUntil: op.enabled ? ctx.now : r.handledUntil },
      );
    case 'remove':
      if (!doc.reminders.some((r) => r.id === op.id)) return doc;
      return { ...doc, reminders: doc.reminders.filter((r) => r.id !== op.id) };
  }
}

/** Próxima ocorrência ainda não tratada (pode estar no passado: dispara assim que possível). */
export function pendingOccurrence(r: Reminder, timeZone: string): number | null {
  return nextOccurrence(r.at, r.repeat, r.handledUntil, timeZone);
}

export function reminderAlerts(doc: RemindersDoc, ctx: AlertContext): DueAlert[] {
  const alerts: DueAlert[] = [];
  for (const r of doc.reminders) {
    if (!r.enabled) continue;
    const at = pendingOccurrence(r, ctx.timeZone);
    if (at === null) continue;
    alerts.push({ key: `${r.id}@${at}`, at, title: r.title, body: r.notes, sound: r.sound });
  }
  return alerts;
}

/**
 * Registra o disparo. Um disparo atrasado cobre também as ocorrências perdidas no meio
 * (PC desligado por dias = um aviso, não vários).
 */
export function fireReminder(doc: RemindersDoc, key: string, firedAt: number): RemindersDoc {
  const sep = key.lastIndexOf('@');
  const id = key.slice(0, sep);
  const occurrence = Number(key.slice(sep + 1));
  if (sep < 0 || !Number.isFinite(occurrence)) return doc;
  return {
    ...doc,
    reminders: doc.reminders.map((r) =>
      r.id === id ? { ...r, handledUntil: Math.max(r.handledUntil, occurrence, firedAt) } : r,
    ),
  };
}

/** Lembretes com a próxima ocorrência, em ordem (os que não têm próxima, no fim). */
export function upcomingReminders(
  doc: RemindersDoc,
  timeZone: string,
): { reminder: Reminder; next: number | null }[] {
  return doc.reminders
    .map((reminder) => ({ reminder, next: pendingOccurrence(reminder, timeZone) }))
    .sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity));
}

/** Sugestão para um lembrete novo: a próxima hora cheia, em hora local. */
export function defaultReminderAt(now: number, timeZone: string): string {
  const w = instantToWall(now, timeZone);
  const d = new Date(Date.UTC(w.year, w.month - 1, w.day, w.hour + 1, 0));
  return formatWall({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: 0,
  });
}
