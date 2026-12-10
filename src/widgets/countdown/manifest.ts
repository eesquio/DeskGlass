import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const countdownConfigSchema = z.object({
  /** Nome no topo do card (modelo Lista). */
  title: z.string().max(40),
  /** Mantém no card os eventos que já passaram (no fim da lista). */
  showPast: z.boolean(),
});
export type CountdownConfig = z.infer<typeof countdownConfigSchema>;

export const manifest: WidgetManifest<CountdownConfig> = {
  id: 'countdown',
  name: 'Contagem regressiva',
  description: 'Quantos dias faltam para viagens, aniversários e outros eventos.',
  icon: '⏳',
  size: {
    min: { width: 180, height: 120 },
    max: { width: 900, height: 1200 },
    default: { width: 300, height: 280 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 300, height: 280 } },
    { id: 'destaque', name: 'Destaque', size: { width: 260, height: 220 } },
  ],
  defaultLayout: 'lista',
  configSchema: countdownConfigSchema,
  defaultConfig: { title: 'Contagem regressiva', showPast: true },
};
