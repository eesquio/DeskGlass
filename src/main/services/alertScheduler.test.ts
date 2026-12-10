import { describe, expect, it, vi } from 'vitest';
import type { DueAlert } from '@widgets/data';
import {
  applyRemindersOp,
  emptyReminders,
  fireReminder,
  reminderAlerts,
  type RemindersDoc,
} from '@widgets/reminders/logic';
import { AlertScheduler, MAX_WAIT_MS } from './alertScheduler';

const SP = 'America/Sao_Paulo';
const utc = (s: string) => Date.parse(s);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Relógio de mentira: `advance` = tempo passando com o PC ligado; `jump` = PC suspenso. */
function fakeClock(start: number) {
  let now = start;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const delays: number[] = [];
  return {
    now: () => now,
    setTimer: (fn: () => void, ms: number) => {
      delays.push(ms);
      timers.set(++seq, { at: now + ms, fn });
      return seq;
    },
    clearTimer: (id: unknown) => void timers.delete(id as number),
    delays,
    pendingTimers: () => timers.size,
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        timers.delete(next[0]);
        now = Math.max(now, next[1].at);
        next[1].fn();
      }
      now = end;
    },
    jump(ms: number) {
      now += ms;
    },
  };
}

/** Agendador real com o domínio de lembretes de verdade, num documento em memória. */
function reminderSetup(
  start: number,
  at: string,
  repeat: 'none' | 'daily',
  initial?: RemindersDoc,
) {
  const clock = fakeClock(start);
  let doc =
    initial ??
    applyRemindersOp(
      emptyReminders(),
      { type: 'add', title: 'Remédio', notes: '', at, repeat, sound: true },
      { now: start, newId: () => 'r1' },
    );
  const notified: { at: number; lateMs: number }[] = [];
  const scheduler: AlertScheduler = new AlertScheduler({
    collect: () =>
      reminderAlerts(doc, { cards: [], timeZone: SP, now: clock.now() }).map((alert) => ({
        domain: 'reminders',
        alert,
      })),
    fire: (_domain, key, firedAt) => {
      doc = fireReminder(doc, key, firedAt);
      // Como no app: gravar avisa a mudança, e a mudança reagenda (chamada reentrante).
      scheduler.reschedule();
    },
    notify: (alert, lateMs) => notified.push({ at: alert.at, lateMs }),
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  });
  scheduler.start();
  return { clock, scheduler, notified, doc: () => doc };
}

describe('AlertScheduler', () => {
  it('dispara na hora, uma vez', () => {
    // 07:00 em São Paulo; lembrete único às 08:00.
    const { clock, notified } = reminderSetup(utc('2026-12-10T10:00Z'), '2026-12-10T08:00', 'none');
    clock.advance(HOUR - 60_000);
    expect(notified).toEqual([]);
    clock.advance(60_000);
    expect(notified).toEqual([{ at: utc('2026-12-10T11:00Z'), lateMs: 0 }]);
    clock.advance(2 * DAY);
    expect(notified).toHaveLength(1);
  });

  it('app aberto por 3 dias com lembrete diário: 3 disparos e espera máxima de 60 s', () => {
    const { clock, notified } = reminderSetup(
      utc('2026-12-10T10:00Z'),
      '2026-12-10T08:00',
      'daily',
    );
    clock.advance(3 * DAY);
    expect(notified.map((n) => new Date(n.at).toISOString())).toEqual([
      '2026-12-10T11:00:00.000Z',
      '2026-12-11T11:00:00.000Z',
      '2026-12-12T11:00:00.000Z',
    ]);
    expect(notified.every((n) => n.lateMs === 0)).toBe(true);
    expect(Math.max(...clock.delays)).toBeLessThanOrEqual(MAX_WAIT_MS);
  });

  it('PC suspenso por 5 h na hora do lembrete: um disparo atrasado ao voltar', () => {
    const { clock, scheduler, notified } = reminderSetup(
      utc('2026-12-10T10:00Z'),
      '2026-12-10T08:00',
      'daily',
    );
    clock.advance(30 * 60_000); // 07:30
    clock.jump(5 * HOUR); // 12:30, sem timers rodarem
    scheduler.wake();
    expect(notified).toEqual([{ at: utc('2026-12-10T11:00Z'), lateMs: 4.5 * HOUR }]);
    clock.advance(DAY);
    expect(notified).toHaveLength(2);
  });

  it('PC desligado por 3 dias: um disparo só, não um por dia perdido', () => {
    const start = utc('2026-12-10T10:00Z');
    const first = reminderSetup(start, '2026-12-10T08:00', 'daily');
    first.scheduler.stop();
    const later = reminderSetup(start + 3 * DAY, '', 'daily', first.doc());
    expect(later.notified).toHaveLength(1);
    expect(later.notified[0]!.at).toBe(utc('2026-12-10T11:00Z'));
  });

  it('reiniciar o app depois de disparar não repete o aviso', () => {
    const first = reminderSetup(utc('2026-12-10T10:00Z'), '2026-12-10T08:00', 'none');
    first.clock.advance(HOUR + 30_000);
    expect(first.notified).toHaveLength(1);
    first.scheduler.stop();
    const restarted = reminderSetup(first.clock.now(), '', 'none', first.doc());
    restarted.clock.advance(DAY);
    expect(restarted.notified).toEqual([]);
  });

  it('alerta vencido há mais que staleAfterMs é registrado sem notificar', () => {
    const now = utc('2026-12-10T12:00Z');
    const clock = fakeClock(now);
    const alert: DueAlert = {
      key: 't@1',
      at: now - 20 * 60_000,
      title: 'Timer',
      body: '',
      sound: true,
      staleAfterMs: 10 * 60_000,
    };
    let alerts = [{ domain: 'timer', alert }];
    const fire = vi.fn(() => {
      alerts = [];
    });
    const notify = vi.fn();
    new AlertScheduler({
      collect: () => alerts,
      fire,
      notify,
      now: clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    }).start();
    expect(fire).toHaveBeenCalledWith('timer', 't@1', now);
    expect(notify).not.toHaveBeenCalled();
  });

  it('sem alertas não deixa timer rodando; erro ao gravar não repete nem derruba', () => {
    const clock = fakeClock(0);
    const alert: DueAlert = { key: 'x@0', at: 0, title: 'X', body: '', sound: false };
    const notify = vi.fn();
    const scheduler = new AlertScheduler({
      collect: () => [{ domain: 'd', alert }],
      fire: () => {
        throw new Error('somente leitura');
      },
      notify,
      now: clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      logger: { info: () => {}, warn: () => {} },
    });
    scheduler.start();
    clock.advance(5 * 60_000);
    // Mesmo sem conseguir gravar, avisa uma vez só nesta sessão.
    expect(notify).toHaveBeenCalledTimes(1);

    const idle = fakeClock(0);
    new AlertScheduler({
      collect: () => [],
      fire: () => {},
      notify: () => {},
      now: idle.now,
      setTimer: idle.setTimer,
      clearTimer: idle.clearTimer,
    }).start();
    expect(idle.pendingTimers()).toBe(0);
  });
});
