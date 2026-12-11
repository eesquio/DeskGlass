import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const diskNetConfigSchema = z.object({
  /** Raízes das unidades mostradas ("C:\\"); vazio = todas. */
  drives: z.array(z.string().min(2).max(4)).max(26),
  /** 'auto' (a conexão com a internet) ou o id de um adaptador. */
  adapter: z.string().min(1).max(100),
  unit: z.enum(['bits', 'bytes']),
  /** Gráfico dos últimos 60 segundos. */
  showChart: z.boolean(),
});
export type DiskNetConfig = z.infer<typeof diskNetConfigSchema>;

export const manifest: WidgetManifest<DiskNetConfig> = {
  id: 'disknet',
  name: 'Disco e rede',
  description: 'Espaço livre de cada unidade e velocidade de download e upload em tempo real.',
  icon: '💽',
  size: {
    min: { width: 180, height: 110 },
    max: { width: 700, height: 700 },
    default: { width: 300, height: 280 },
  },
  layouts: [
    { id: 'completo', name: 'Completo', size: { width: 300, height: 280 } },
    { id: 'discos', name: 'Só discos', size: { width: 280, height: 190 } },
    { id: 'rede', name: 'Só rede', size: { width: 260, height: 190 } },
  ],
  defaultLayout: 'completo',
  configSchema: diskNetConfigSchema,
  defaultConfig: { drives: [], adapter: 'auto', unit: 'bits', showChart: true },
};
