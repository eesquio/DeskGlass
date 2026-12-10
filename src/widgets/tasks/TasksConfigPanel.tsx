import { Segmented, TextField } from '@ui/controls';
import type { ConfigPanelProps } from '../types';
import type { TasksConfig } from './manifest';

const POSITIONS = [
  { value: 'fim', label: 'No fim da lista' },
  { value: 'topo', label: 'No topo da lista' },
] as const;

export function TasksConfigPanel({ config, onChange }: ConfigPanelProps<TasksConfig>) {
  return (
    <>
      <TextField
        label="Nome da lista"
        hint="Aparece no topo do card (modelos Lista e Cartões)."
        value={config.title}
        maxLength={40}
        placeholder="Tarefas"
        onChange={(title) => onChange({ ...config, title })}
      />
      <Segmented
        label="Tarefas novas entram"
        value={config.addPosition}
        options={POSITIONS}
        onChange={(addPosition) => onChange({ ...config, addPosition })}
      />
      <p className="dg-panel-hint">
        No card: clique duas vezes numa tarefa para editar; arraste pela alça ou use Alt+↑ e Alt+↓
        para reordenar. As tarefas ficam em data\tasks.json.
      </p>
    </>
  );
}
