import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const clockConfigSchema = z.object({
  hour12: z.boolean(),
  seconds: z.boolean(),
});

export type ClockConfig = z.infer<typeof clockConfigSchema>;

export const manifest: WidgetManifest<ClockConfig> = {
  id: 'clock',
  name: 'Hora',
  description: 'Hora do computador em vários modelos: digital, analógico, minimalista e flip.',
  icon: '🕒',
  size: {
    min: { width: 140, height: 70 },
    max: { width: 1000, height: 700 },
    default: { width: 300, height: 130 },
  },
  layouts: [
    { id: 'digital', name: 'Digital', size: { width: 300, height: 130 } },
    { id: 'analogico', name: 'Analógico', size: { width: 220, height: 220 } },
    { id: 'minimalista', name: 'Grande minimalista', size: { width: 420, height: 170 } },
    { id: 'flip', name: 'Flip', size: { width: 420, height: 140 } },
  ],
  defaultLayout: 'digital',
  configSchema: clockConfigSchema,
  defaultConfig: { hour12: false, seconds: false },
};
