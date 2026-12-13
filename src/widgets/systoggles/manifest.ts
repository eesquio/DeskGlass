import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const sysTogglesConfigSchema = z.object({
  show: z.object({ wifi: z.boolean(), bluetooth: z.boolean(), airplane: z.boolean() }),
  /** Segundo clique antes de desligar (um teclado ou mouse Bluetooth pararia de funcionar). */
  confirmOff: z.boolean(),
});
export type SysTogglesConfig = z.infer<typeof sysTogglesConfigSchema>;

export const manifest: WidgetManifest<SysTogglesConfig> = {
  id: 'systoggles',
  name: 'Atalhos do sistema',
  description: 'Liga e desliga o Wi-Fi e o Bluetooth, e mostra e abre o modo avião do Windows.',
  icon: '📶',
  size: {
    min: { width: 90, height: 60 },
    max: { width: 600, height: 500 },
    default: { width: 320, height: 110 },
  },
  layouts: [
    { id: 'botoes', name: 'Botões', size: { width: 320, height: 110 } },
    { id: 'lista', name: 'Lista', size: { width: 260, height: 170 } },
    { id: 'icones', name: 'Só ícones', size: { width: 190, height: 74 } },
  ],
  defaultLayout: 'botoes',
  configSchema: sysTogglesConfigSchema,
  defaultConfig: { show: { wifi: true, bluetooth: true, airplane: true }, confirmOff: true },
};
