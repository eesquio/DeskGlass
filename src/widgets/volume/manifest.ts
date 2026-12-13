import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const volumeConfigSchema = z.object({
  /** Só os programas que estão tocando agora (senão, todos com áudio aberto). */
  onlyPlaying: z.boolean(),
  showSystemSounds: z.boolean(),
});
export type VolumeConfig = z.infer<typeof volumeConfigSchema>;

export const manifest: WidgetManifest<VolumeConfig> = {
  id: 'volume',
  name: 'Volume por aplicativo',
  description:
    'Volume e mudo de cada programa, volume geral e escolha da saída de áudio do Windows.',
  icon: '🔊',
  size: {
    min: { width: 200, height: 84 },
    max: { width: 700, height: 900 },
    default: { width: 320, height: 300 },
  },
  layouts: [
    { id: 'completo', name: 'Completo', size: { width: 320, height: 300 } },
    { id: 'programas', name: 'Só programas', size: { width: 300, height: 220 } },
    { id: 'geral', name: 'Só volume geral', size: { width: 300, height: 100 } },
  ],
  defaultLayout: 'completo',
  configSchema: volumeConfigSchema,
  defaultConfig: { onlyPlaying: false, showSystemSounds: true },
};
