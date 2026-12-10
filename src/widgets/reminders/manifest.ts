import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const remindersConfigSchema = z.object({
  /** Nome no topo do card. */
  title: z.string().max(40),
  /** Mostra a observação de cada lembrete embaixo do título. */
  showNotes: z.boolean(),
});
export type RemindersConfig = z.infer<typeof remindersConfigSchema>;

export const manifest: WidgetManifest<RemindersConfig> = {
  id: 'reminders',
  name: 'Lembretes',
  description:
    'Avisos com data e hora, repetição e notificação do Windows, mesmo com o card oculto.',
  icon: '⏰',
  size: {
    min: { width: 200, height: 120 },
    max: { width: 900, height: 1200 },
    default: { width: 300, height: 250 },
  },
  layouts: [
    { id: 'proximos', name: 'Próximos', size: { width: 300, height: 250 } },
    { id: 'lista', name: 'Lista completa', size: { width: 320, height: 380 } },
  ],
  defaultLayout: 'proximos',
  configSchema: remindersConfigSchema,
  defaultConfig: { title: 'Lembretes', showNotes: false },
};
