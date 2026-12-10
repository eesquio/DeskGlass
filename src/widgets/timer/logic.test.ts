import { describe, expect, it } from 'vitest';
import {
  STALE_MS,
  applyTimerOp,
  elapsedMs,
  emptyTimer,
  fireTimer,
  formatClock,
  timerAlerts,
  timerView,
  type TimerOp,
  type TimerState,
} from './logic';
import { manifest, type TimerConfig } from './manifest';

const MIN = 60_000;
const t0 = Date.parse('2026-12-10T12:00Z');
const cfg = (o: Partial<TimerConfig>): TimerConfig => ({ ...manifest.defaultConfig, ...o });
const run = (state: TimerState, op: TimerOp, now: number) =>
  applyTimerOp(state, op, { now, newId: () => 'x' });
const started = (now = t0) => run(emptyTimer(), { type: 'start' }, now);

describe('cronômetro', () => {
  it('tempo sempre do relógio: iniciar, pausar, continuar, zerar', () => {
    let s = started();
    expect(elapsedMs(s, t0 + 5000)).toBe(5000);
    s = run(s, { type: 'pause' }, t0 + 5000);
    expect(elapsedMs(s, t0 + 99_000)).toBe(5000);
    s = run(s, { type: 'start' }, t0 + 100_000);
    expect(elapsedMs(s, t0 + 103_000)).toBe(8000);
    expect(run(s, { type: 'reset' }, t0)).toEqual(emptyTimer());
    expect(timerAlerts(s, cfg({ mode: 'cronometro' }))).toEqual([]);
  });

  it('iniciar o que já está rodando não muda nada', () => {
    const s = started();
    expect(run(s, { type: 'start' }, t0 + 1000)).toBe(s);
  });
});

describe('timer', () => {
  const c = cfg({ mode: 'timer', timerSeconds: 600 });

  it('avisa no fim, contando as pausas; disparar deixa esgotado', () => {
    let s = started();
    s = run(s, { type: 'pause' }, t0 + MIN);
    s = run(s, { type: 'start' }, t0 + 2 * MIN);
    const [alert] = timerAlerts(s, c);
    expect(alert).toMatchObject({
      key: String(t0 + 11 * MIN),
      at: t0 + 11 * MIN,
      title: 'Timer',
      body: 'Tempo esgotado (10 min).',
      sound: true,
      staleAfterMs: STALE_MS,
    });
    const done = fireTimer(s, alert!.key, alert!.at, c);
    expect(done.status).toBe('done');
    expect(timerView(done, c, t0 + 20 * MIN)).toMatchObject({ displayMs: 0, progress: 1 });
    expect(timerAlerts(done, c)).toEqual([]);
    // Iniciar de novo recomeça do zero.
    expect(timerView(run(done, { type: 'start' }, t0 + 30 * MIN), c, t0 + 30 * MIN)).toMatchObject({
      displayMs: 600_000,
      status: 'running',
    });
  });

  it('aviso que não vale mais (pausou bem na hora) é ignorado', () => {
    const s = started();
    const [alert] = timerAlerts(s, c);
    const paused = run(s, { type: 'pause' }, t0 + 5 * MIN);
    expect(fireTimer(paused, alert!.key, alert!.at, c)).toBe(paused);
  });

  it('mostra o que falta e o progresso', () => {
    expect(timerView(started(), c, t0 + 150_000)).toMatchObject({
      displayMs: 450_000,
      totalMs: 600_000,
      progress: 0.25,
    });
  });
});

describe('pomodoro', () => {
  const c = cfg({
    mode: 'pomodoro',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLong: 2,
    autoStart: true,
  });
  const fireNext = (s: TimerState, config = c, late = 0) => {
    const [alert] = timerAlerts(s, config);
    return { alert: alert!, next: fireTimer(s, alert!.key, alert!.at + late, config) };
  };

  it('foco, pausa curta, foco, pausa longa, foco: cada etapa começa no fim da anterior', () => {
    let s = started();
    const steps: string[] = [];
    for (let i = 0; i < 4; i++) {
      const { alert, next } = fireNext(s);
      steps.push(`${alert.title}: ${alert.body}`);
      expect(next).toMatchObject({ status: 'running', startedAt: alert.at, elapsedMs: 0 });
      s = next;
    }
    expect(steps).toEqual([
      'Pomodoro: pausa: Hora da pausa curta (5 min).',
      'Pomodoro: foco: Fim da pausa. Hora de focar (25 min).',
      'Pomodoro: pausa: Hora da pausa longa (15 min).',
      'Pomodoro: foco: Fim da pausa. Hora de focar (25 min).',
    ]);
    expect(s).toMatchObject({ phase: 'focus', cycle: 0, startedAt: t0 + 70 * MIN });
  });

  it('sem início automático, a próxima etapa espera', () => {
    const { alert, next } = fireNext(started(), { ...c, autoStart: false });
    expect(alert.body).toBe('Hora da pausa curta (5 min). Inicie no card quando quiser.');
    expect(next).toMatchObject({ status: 'idle', phase: 'short', cycle: 1, elapsedMs: 0 });
  });

  it('etapa vencida há mais de 10 min (PC desligado) não emenda a próxima', () => {
    const { next } = fireNext(started(), c, STALE_MS + MIN);
    expect(next).toMatchObject({ status: 'idle', phase: 'short' });
  });

  it('pular etapa conta o foco e segue rodando', () => {
    const s = run(started(), { type: 'skip', cyclesBeforeLong: 2 }, t0 + 10 * MIN);
    expect(s).toMatchObject({
      status: 'running',
      phase: 'short',
      cycle: 1,
      startedAt: t0 + 10 * MIN,
    });
    const idle = run(emptyTimer(), { type: 'skip', cyclesBeforeLong: 2 }, t0);
    expect(idle).toMatchObject({ status: 'idle', phase: 'short' });
  });

  it('mostra a etapa e o ciclo', () => {
    expect(timerView(started(), c, t0 + 5 * MIN)).toMatchObject({
      phase: 'focus',
      displayMs: 20 * MIN,
      cycleLabel: 'Ciclo 1 de 2',
    });
  });
});

describe('formatClock', () => {
  it('minutos e segundos; horas quando precisa', () => {
    expect(formatClock(450_000, true)).toBe('07:30');
    expect(formatClock(449_001, true)).toBe('07:30');
    expect(formatClock(449_999, false)).toBe('07:29');
    expect(formatClock(3_723_000, false)).toBe('1:02:03');
    expect(formatClock(0, true)).toBe('00:00');
  });
});
