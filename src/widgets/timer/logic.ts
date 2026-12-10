import { z } from 'zod';
import type { DataContext, DueAlert } from '../data';
import type { TimerConfig } from './manifest';

const MIN = 60_000;

/** Fim vencido há mais que isto: registrado sem aviso, e o Pomodoro não emenda a etapa. */
export const STALE_MS = 10 * MIN;

export const PHASES = ['focus', 'short', 'long'] as const;
export type Phase = (typeof PHASES)[number];

/**
 * Estado de um card. O tempo nunca é contado por tique: é `elapsedMs` acumulado até
 * `startedAt` mais o relógio desde então, por isso sobrevive a reinício e suspensão.
 */
export const timerStateSchema = z.object({
  status: z.enum(['idle', 'running', 'paused', 'done']),
  startedAt: z.number().nullable(),
  elapsedMs: z.number().min(0),
  phase: z.enum(PHASES),
  /** Focos concluídos desde a última pausa longa. */
  cycle: z.number().int().min(0).max(100),
});
export type TimerState = z.infer<typeof timerStateSchema>;

export const timerOpSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('skip'), cyclesBeforeLong: z.number().int().min(2).max(12) }),
]);
export type TimerOp = z.infer<typeof timerOpSchema>;

export function emptyTimer(): TimerState {
  return { status: 'idle', startedAt: null, elapsedMs: 0, phase: 'focus', cycle: 0 };
}

export function elapsedMs(state: TimerState, now: number): number {
  const running = state.status === 'running' && state.startedAt !== null;
  return state.elapsedMs + (running ? Math.max(0, now - state.startedAt!) : 0);
}

/** Próxima etapa do Pomodoro (o foco que termina conta um ciclo). */
function advance(state: TimerState, cyclesBeforeLong: number): Pick<TimerState, 'phase' | 'cycle'> {
  if (state.phase !== 'focus')
    return { phase: 'focus', cycle: state.phase === 'long' ? 0 : state.cycle };
  const cycle = state.cycle + 1;
  return { phase: cycle % cyclesBeforeLong === 0 ? 'long' : 'short', cycle };
}

export function applyTimerOp(state: TimerState, op: TimerOp, ctx: DataContext): TimerState {
  switch (op.type) {
    case 'start':
      if (state.status === 'running') return state;
      return {
        ...state,
        status: 'running',
        startedAt: ctx.now,
        // Esgotado: recomeça do zero.
        elapsedMs: state.status === 'done' ? 0 : state.elapsedMs,
      };
    case 'pause':
      if (state.status !== 'running') return state;
      return { ...state, status: 'paused', startedAt: null, elapsedMs: elapsedMs(state, ctx.now) };
    case 'reset':
      return emptyTimer();
    case 'skip': {
      const running = state.status === 'running';
      return {
        ...advance(state, op.cyclesBeforeLong),
        status: running ? 'running' : 'idle',
        startedAt: running ? ctx.now : null,
        elapsedMs: 0,
      };
    }
  }
}

export function phaseDurationMs(config: TimerConfig, phase: Phase): number {
  if (config.mode === 'timer') return config.timerSeconds * 1000;
  const minutes = {
    focus: config.focusMinutes,
    short: config.shortBreakMinutes,
    long: config.longBreakMinutes,
  }[phase];
  return minutes * MIN;
}

/** Instante em que a etapa atual termina (só rodando e com duração). */
function endAt(state: TimerState, config: TimerConfig): number | null {
  if (config.mode === 'cronometro' || state.status !== 'running' || state.startedAt === null) {
    return null;
  }
  return state.startedAt + phaseDurationMs(config, state.phase) - state.elapsedMs;
}

function alertText(state: TimerState, config: TimerConfig): { title: string; body: string } {
  if (config.mode === 'timer') {
    return { title: 'Timer', body: `Tempo esgotado (${durationText(config.timerSeconds)}).` };
  }
  const later = config.autoStart ? '' : ' Inicie no card quando quiser.';
  if (state.phase !== 'focus') {
    return {
      title: 'Pomodoro: foco',
      body: `Fim da pausa. Hora de focar (${config.focusMinutes} min).${later}`,
    };
  }
  const next = advance(state, config.cyclesBeforeLong).phase;
  const minutes = next === 'long' ? config.longBreakMinutes : config.shortBreakMinutes;
  return {
    title: 'Pomodoro: pausa',
    body: `Hora da pausa ${next === 'long' ? 'longa' : 'curta'} (${minutes} min).${later}`,
  };
}

/** "10 min", "1 min 30 s", "45 s", "1 h 30 min". */
function durationText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [h && `${h} h`, m && `${m} min`, s && `${s} s`].filter(Boolean);
  return parts.join(' ');
}

export function timerAlerts(state: TimerState, config: TimerConfig): DueAlert[] {
  const at = endAt(state, config);
  if (at === null) return [];
  return [
    {
      key: String(at),
      at,
      ...alertText(state, config),
      sound: config.sound,
      staleAfterMs: STALE_MS,
    },
  ];
}

/** O fim da etapa chegou: timer fica esgotado; Pomodoro passa para a próxima etapa. */
export function fireTimer(
  state: TimerState,
  key: string,
  firedAt: number,
  config: TimerConfig,
): TimerState {
  const at = endAt(state, config);
  if (at === null || String(at) !== key) return state;
  if (config.mode === 'timer') {
    return {
      ...state,
      status: 'done',
      startedAt: null,
      elapsedMs: phaseDurationMs(config, state.phase),
    };
  }
  // Atrasado demais (PC desligado ou suspenso): a próxima etapa espera a pessoa.
  const chain = config.autoStart && firedAt - at <= STALE_MS;
  return {
    ...advance(state, config.cyclesBeforeLong),
    status: chain ? 'running' : 'idle',
    startedAt: chain ? at : null,
    elapsedMs: 0,
  };
}

export interface TimerView {
  status: TimerState['status'];
  phase: Phase;
  /** Cronômetro: tempo decorrido; timer e Pomodoro: quanto falta. */
  displayMs: number;
  /** Duração da etapa (0 no cronômetro). */
  totalMs: number;
  /** 0 a 1 (0 no cronômetro). */
  progress: number;
  /** Pomodoro: "Ciclo 2 de 4". */
  cycleLabel: string;
}

export function timerView(state: TimerState, config: TimerConfig, now: number): TimerView {
  const elapsed = elapsedMs(state, now);
  const base = { status: state.status, phase: state.phase, cycleLabel: '' };
  if (config.mode === 'cronometro') return { ...base, displayMs: elapsed, totalMs: 0, progress: 0 };
  const totalMs = phaseDurationMs(config, state.phase);
  const done = Math.min(elapsed, totalMs);
  const cycle = Math.min(state.cycle + 1, config.cyclesBeforeLong);
  return {
    ...base,
    displayMs: totalMs - done,
    totalMs,
    progress: totalMs > 0 ? done / totalMs : 0,
    cycleLabel:
      config.mode === 'pomodoro' && state.phase === 'focus'
        ? `Ciclo ${cycle} de ${config.cyclesBeforeLong}`
        : '',
  };
}

/** "07:30" ou "1:02:03". `roundUp` para contagem regressiva (mostra 00:01 até o fim). */
export function formatClock(ms: number, roundUp: boolean): string {
  const total = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
