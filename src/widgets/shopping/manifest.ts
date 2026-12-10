import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const shoppingConfigSchema = z.object({
  /** Nome da lista, no topo do card (ex.: "Mercado", "Farmácia"). */
  title: z.string().max(40),
});
export type ShoppingConfig = z.infer<typeof shoppingConfigSchema>;

export const manifest: WidgetManifest<ShoppingConfig> = {
  id: 'shopping',
  name: 'Lista de compras',
  description: 'Itens com quantidade opcional; marque o que já comprou e limpe de uma vez.',
  icon: '🛒',
  needsKeyboard: true,
  size: {
    min: { width: 200, height: 150 },
    max: { width: 1000, height: 1400 },
    default: { width: 300, height: 340 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 300, height: 340 } },
    { id: 'colunas', name: 'Duas colunas', size: { width: 440, height: 300 } },
  ],
  defaultLayout: 'lista',
  configSchema: shoppingConfigSchema,
  defaultConfig: { title: 'Compras' },
};
