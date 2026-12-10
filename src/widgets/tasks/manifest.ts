import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const tasksConfigSchema = z.object({
  /** Nome da lista, no topo do card (ex.: "Trabalho", "Casa"). */
  title: z.string().max(40),
  /** Onde entram as tarefas novas. */
  addPosition: z.enum(['fim', 'topo']),
});
export type TasksConfig = z.infer<typeof tasksConfigSchema>;

export const manifest: WidgetManifest<TasksConfig> = {
  id: 'tasks',
  name: 'Tarefas',
  description: 'Lista de tarefas com caixas de marcar, ordem por arraste e concluídas recolhíveis.',
  icon: '✅',
  needsKeyboard: true,
  size: {
    min: { width: 200, height: 150 },
    max: { width: 1000, height: 1400 },
    default: { width: 300, height: 340 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 300, height: 340 } },
    { id: 'compacta', name: 'Compacta', size: { width: 260, height: 260 } },
    { id: 'cartoes', name: 'Cartões', size: { width: 320, height: 380 } },
  ],
  defaultLayout: 'lista',
  configSchema: tasksConfigSchema,
  defaultConfig: { title: 'Tarefas', addPosition: 'fim' },
};
