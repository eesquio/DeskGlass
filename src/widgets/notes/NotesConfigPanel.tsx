import { Toggle } from '@ui/controls';
import type { ConfigPanelProps } from '../types';
import type { NotesConfig } from './manifest';

export function NotesConfigPanel({ config, onChange }: ConfigPanelProps<NotesConfig>) {
  return (
    <>
      <Toggle
        label="Mostrar a barra de ações"
        hint="Copiar a nota, colar e apagar. Ctrl+C e Ctrl+V funcionam sempre."
        checked={config.showToolbar}
        onChange={(showToolbar) => onChange({ ...config, showToolbar })}
      />
      <Toggle
        label="Fonte de largura fixa"
        hint="Boa para listas alinhadas e trechos de código."
        checked={config.monospace}
        onChange={(monospace) => onChange({ ...config, monospace })}
      />
      <p className="dg-panel-hint">
        O texto é salvo sozinho enquanto você digita, em data\notes.json.
      </p>
    </>
  );
}
