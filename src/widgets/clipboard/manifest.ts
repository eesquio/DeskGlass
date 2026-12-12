import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const clipboardConfigSchema = z.object({
  /** Campo de busca no topo do card. */
  showSearch: z.boolean(),
});
export type ClipboardConfig = z.infer<typeof clipboardConfigSchema>;

export const manifest: WidgetManifest<ClipboardConfig> = {
  id: 'clipboard',
  name: 'Histórico da área de transferência',
  description:
    'Os últimos textos copiados, para copiar de novo com um clique. Fica só neste computador; ' +
    'senhas copiadas de textos comuns também podem ser guardadas.',
  icon: '📋',
  needsKeyboard: true,
  size: {
    min: { width: 200, height: 160 },
    max: { width: 700, height: 900 },
    default: { width: 300, height: 340 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 300, height: 340 } },
    { id: 'compacta', name: 'Compacta', size: { width: 280, height: 300 } },
  ],
  defaultLayout: 'lista',
  configSchema: clipboardConfigSchema,
  defaultConfig: { showSearch: true },
};
