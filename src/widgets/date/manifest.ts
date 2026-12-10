import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const dateConfigSchema = z.object({
  /** 0 = domingo (padrão no Brasil), 1 = segunda (ISO). */
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  showWeekNumber: z.boolean(),
  highlightToday: z.boolean(),
});

export type DateConfig = z.infer<typeof dateConfigSchema>;

export const manifest: WidgetManifest<DateConfig> = {
  id: 'date',
  name: 'Data',
  description: 'Dia da semana, data completa ou calendário do mês, com o número da semana.',
  icon: '📅',
  size: {
    min: { width: 140, height: 60 },
    max: { width: 1000, height: 900 },
    default: { width: 300, height: 130 },
  },
  layouts: [
    { id: 'dia-e-semana', name: 'Dia e semana', size: { width: 300, height: 130 } },
    { id: 'dia-semana', name: 'Dia da semana', size: { width: 320, height: 120 } },
    { id: 'completa', name: 'Data completa', size: { width: 440, height: 100 } },
    { id: 'calendario', name: 'Calendário mensal', size: { width: 320, height: 300 } },
  ],
  defaultLayout: 'dia-e-semana',
  configSchema: dateConfigSchema,
  defaultConfig: { weekStartsOn: 0, showWeekNumber: true, highlightToday: true },
};
