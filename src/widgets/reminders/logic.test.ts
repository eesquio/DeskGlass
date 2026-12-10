import { describe, expect, it } from 'vitest';
import {
  applyRemindersOp,
  defaultReminderAt,
  emptyReminders,
  fireReminder,
  reminderAlerts,
  remindersOpSchema,
  upcomingReminders,
  type RemindersDoc,
} from './logic';

const SP = 'America/Sao_Paulo';
const utc = (s: string) => Date.parse(s);
const ctx = (now: number) => ({ now, newId: () => 'r1' });
const alertCtx = (now: number) => ({ cards: [], timeZone: SP, now });

const created = (now: number, at: string, repeat = 'daily' as const): RemindersDoc =>
  applyRemindersOp(
    emptyReminders(),
    { type: 'add', title: 'Remédio', notes: '', at, repeat, sound: true },
    ctx(now),
  );

describe('lembretes', () => {
  it('novo lembrete não dispara ocorrências que já passaram', () => {
    // Criado às 10:00 (SP) para as 08:00 diárias: o primeiro aviso é amanhã.
    const doc = created(utc('2026-12-10T13:00Z'), '2026-12-10T08:00');
    const [alert] = reminderAlerts(doc, alertCtx(utc('2026-12-10T13:00Z')));
    expect(new Date(alert!.at).toISOString()).toBe('2026-12-11T11:00:00.000Z');
    expect(alert).toMatchObject({ key: `r1@${alert!.at}`, title: 'Remédio', sound: true });
  });

  it('disparar registra a ocorrência; o próximo é a seguinte', () => {
    const doc = created(utc('2026-12-10T10:00Z'), '2026-12-10T08:00');
    const [first] = reminderAlerts(doc, alertCtx(0));
    const after = fireReminder(doc, first!.key, first!.at);
    const [second] = reminderAlerts(after, alertCtx(0));
    expect(second!.at - first!.at).toBe(86_400_000);
  });

  it('disparo atrasado (PC desligado 3 dias) cobre as ocorrências perdidas', () => {
    const doc = created(utc('2026-12-10T10:00Z'), '2026-12-10T08:00');
    const [first] = reminderAlerts(doc, alertCtx(0));
    const late = fireReminder(doc, first!.key, utc('2026-12-13T15:00Z'));
    const [next] = reminderAlerts(late, alertCtx(0));
    expect(new Date(next!.at).toISOString()).toBe('2026-12-14T11:00:00.000Z');
  });

  it('desativado não gera alerta; reativar não cobra o que passou', () => {
    const doc = created(utc('2026-12-10T10:00Z'), '2026-12-10T08:00');
    const off = applyRemindersOp(doc, { type: 'set-enabled', id: 'r1', enabled: false }, ctx(0));
    expect(reminderAlerts(off, alertCtx(0))).toEqual([]);
    const on = applyRemindersOp(
      off,
      { type: 'set-enabled', id: 'r1', enabled: true },
      ctx(utc('2026-12-20T12:00Z')),
    );
    expect(new Date(reminderAlerts(on, alertCtx(0))[0]!.at).toISOString()).toBe(
      '2026-12-21T11:00:00.000Z',
    );
  });

  it('editar o horário recomeça a contagem; editar só o título mantém', () => {
    const doc = created(utc('2026-12-10T10:00Z'), '2026-12-10T08:00');
    const base = { type: 'update', id: 'r1', notes: '', repeat: 'daily', sound: true } as const;
    const renamed = applyRemindersOp(
      doc,
      { ...base, title: 'Vitamina', at: '2026-12-10T08:00' },
      ctx(utc('2026-12-12T12:00Z')),
    );
    expect(renamed.reminders[0]!.handledUntil).toBe(doc.reminders[0]!.handledUntil);
    const moved = applyRemindersOp(
      doc,
      { ...base, title: 'Remédio', at: '2026-12-10T21:00' },
      ctx(utc('2026-12-12T12:00Z')),
    );
    expect(moved.reminders[0]!.handledUntil).toBe(utc('2026-12-12T12:00Z'));
  });

  it('sem repetição: depois de disparar não há mais alerta; excluir remove', () => {
    const doc = created(utc('2026-12-10T10:00Z'), '2026-12-24T20:00', 'none' as never);
    const [alert] = reminderAlerts(doc, alertCtx(0));
    expect(reminderAlerts(fireReminder(doc, alert!.key, alert!.at), alertCtx(0))).toEqual([]);
    expect(applyRemindersOp(doc, { type: 'remove', id: 'r1' }, ctx(0)).reminders).toEqual([]);
  });

  it('valida título, data e repetição', () => {
    const add = (at: string, title = 'x') => ({
      type: 'add',
      title,
      notes: '',
      at,
      repeat: 'weekly',
      sound: false,
    });
    expect(remindersOpSchema.safeParse(add('2026-12-10T08:00')).success).toBe(true);
    expect(remindersOpSchema.safeParse(add('2026-02-30T08:00')).success).toBe(false);
    expect(remindersOpSchema.safeParse(add('2026-12-10T08:00', '  ')).success).toBe(false);
  });

  it('próximos: ordenados pela próxima ocorrência, os sem próxima no fim', () => {
    let doc = created(utc('2026-12-10T10:00Z'), '2026-12-10T20:00');
    doc = applyRemindersOp(
      doc,
      {
        type: 'add',
        title: 'Reunião',
        notes: '',
        at: '2026-12-10T15:00',
        repeat: 'none',
        sound: false,
      },
      { now: utc('2026-12-10T10:00Z'), newId: () => 'r2' },
    );
    doc = applyRemindersOp(
      doc,
      {
        type: 'add',
        title: 'Passou',
        notes: '',
        at: '2026-12-01T15:00',
        repeat: 'none',
        sound: false,
      },
      { now: utc('2026-12-10T10:00Z'), newId: () => 'r3' },
    );
    const list = upcomingReminders(doc, SP);
    expect(list.map((r) => r.reminder.title)).toEqual(['Reunião', 'Remédio', 'Passou']);
    expect(list[2]!.next).toBeNull();
  });
});

describe('defaultReminderAt', () => {
  it('próxima hora cheia, em hora local', () => {
    expect(defaultReminderAt(utc('2026-12-10T13:20Z'), SP)).toBe('2026-12-10T11:00');
    expect(defaultReminderAt(utc('2026-12-11T02:40Z'), SP)).toBe('2026-12-11T00:00');
  });
});
