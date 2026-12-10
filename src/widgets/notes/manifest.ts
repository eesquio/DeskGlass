import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const notesConfigSchema = z.object({
  /** Barra com copiar, colar e apagar. */
  showToolbar: z.boolean(),
  /** Fonte de largura fixa (listas, códigos, tabelas simples). */
  monospace: z.boolean(),
});
export type NotesConfig = z.infer<typeof notesConfigSchema>;

export const manifest: WidgetManifest<NotesConfig> = {
  id: 'notes',
  name: 'Bloco de notas',
  description: 'Notas rápidas salvas automaticamente, várias por card.',
  icon: '📝',
  needsKeyboard: true,
  size: {
    min: { width: 200, height: 140 },
    max: { width: 1400, height: 1200 },
    default: { width: 340, height: 280 },
  },
  layouts: [
    { id: 'abas', name: 'Abas', size: { width: 340, height: 280 } },
    { id: 'papel', name: 'Folha única', size: { width: 300, height: 280 } },
    { id: 'lista', name: 'Lista ao lado', size: { width: 480, height: 300 } },
  ],
  defaultLayout: 'abas',
  configSchema: notesConfigSchema,
  defaultConfig: { showToolbar: true, monospace: false },
};
