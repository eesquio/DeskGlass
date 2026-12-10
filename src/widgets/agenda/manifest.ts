import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const agendaConfigSchema = z.object({
  /** Mostra o local embaixo do título. */
  showLocation: z.boolean(),
});
export type AgendaConfig = z.infer<typeof agendaConfigSchema>;

export const manifest: WidgetManifest<AgendaConfig> = {
  id: 'agenda',
  name: 'Agenda do dia',
  description: 'Compromissos do dia em lista ou linha do tempo, com navegação entre os dias.',
  icon: '📅',
  size: {
    min: { width: 200, height: 160 },
    max: { width: 900, height: 1400 },
    default: { width: 300, height: 320 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 300, height: 320 } },
    { id: 'linha', name: 'Linha do tempo', size: { width: 300, height: 440 } },
  ],
  defaultLayout: 'lista',
  configSchema: agendaConfigSchema,
  defaultConfig: { showLocation: true },
};
