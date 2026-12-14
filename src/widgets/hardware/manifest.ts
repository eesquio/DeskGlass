import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const hardwareConfigSchema = z.object({
  show: z.object({
    cpuTemp: z.boolean(),
    cpuUsage: z.boolean(),
    gpuTemp: z.boolean(),
    gpuUsage: z.boolean(),
    memory: z.boolean(),
  }),
});
export type HardwareConfig = z.infer<typeof hardwareConfigSchema>;

export const manifest: WidgetManifest<HardwareConfig> = {
  id: 'hardware',
  name: 'CPU, GPU e memória',
  description: 'Temperatura e uso da CPU e da GPU, e quanto da memória RAM está em uso.',
  icon: '🌡️',
  size: {
    min: { width: 150, height: 50 },
    max: { width: 600, height: 400 },
    default: { width: 260, height: 150 },
  },
  layouts: [{ id: 'barras', name: 'Barras' }],
  defaultLayout: 'barras',
  configSchema: hardwareConfigSchema,
  defaultConfig: {
    show: { cpuTemp: true, cpuUsage: true, gpuTemp: true, gpuUsage: true, memory: true },
  },
};
