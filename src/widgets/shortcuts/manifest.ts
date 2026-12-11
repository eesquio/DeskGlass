import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const shortcutsConfigSchema = z.object({
  /** Nome embaixo do ícone (grade) — na barra o nome aparece só ao passar o mouse. */
  showLabels: z.boolean(),
});
export type ShortcutsConfig = z.infer<typeof shortcutsConfigSchema>;

export const manifest: WidgetManifest<ShortcutsConfig> = {
  id: 'shortcuts',
  name: 'Atalhos rápidos',
  description:
    'Botões para abrir pastas, arquivos, programas e sites, com os ícones do Windows. ' +
    'Arraste itens do Explorer ou do navegador para adicionar.',
  icon: '🚀',
  size: {
    min: { width: 120, height: 70 },
    max: { width: 900, height: 900 },
    default: { width: 300, height: 220 },
  },
  layouts: [
    { id: 'grade', name: 'Grade', size: { width: 300, height: 220 } },
    { id: 'lista', name: 'Lista', size: { width: 240, height: 280 } },
    { id: 'barra', name: 'Barra de ícones', size: { width: 320, height: 80 } },
  ],
  defaultLayout: 'grade',
  configSchema: shortcutsConfigSchema,
  defaultConfig: { showLabels: true },
};
