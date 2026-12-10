import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const TIMER_MODES = ['cronometro', 'timer', 'pomodoro'] as const;

export const timerConfigSchema = z.object({
  mode: z.enum(TIMER_MODES),
  /** Duração do timer. */
  timerSeconds: z.number().int().min(1).max(86_400),
  focusMinutes: z.number().int().min(1).max(180),
  shortBreakMinutes: z.number().int().min(1).max(60),
  longBreakMinutes: z.number().int().min(1).max(120),
  /** Focos até a pausa longa. */
  cyclesBeforeLong: z.number().int().min(2).max(12),
  /** Pomodoro: a próxima etapa começa sozinha. */
  autoStart: z.boolean(),
  /** Sinal sonoro no fim (além da notificação). */
  sound: z.boolean(),
});
export type TimerConfig = z.infer<typeof timerConfigSchema>;

export const manifest: WidgetManifest<TimerConfig> = {
  id: 'timer',
  name: 'Cronômetro e Pomodoro',
  description: 'Cronômetro, timer com aviso e Pomodoro com ciclos de foco e pausa.',
  icon: '⏱️',
  size: {
    min: { width: 170, height: 130 },
    max: { width: 700, height: 700 },
    default: { width: 260, height: 200 },
  },
  layouts: [
    { id: 'digital', name: 'Digital', size: { width: 260, height: 200 } },
    { id: 'anel', name: 'Anel de progresso', size: { width: 240, height: 270 } },
  ],
  defaultLayout: 'digital',
  configSchema: timerConfigSchema,
  defaultConfig: {
    mode: 'pomodoro',
    timerSeconds: 600,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLong: 4,
    autoStart: false,
    sound: true,
  },
};
