import { Toggle } from '@ui/controls';
import type { ConfigPanelProps } from '../types';
import type { ClockConfig } from './manifest';

export function ClockConfigPanel({ config, onChange }: ConfigPanelProps<ClockConfig>) {
  return (
    <>
      <Toggle
        label="Formato 12 horas"
        hint="Mostra AM/PM em vez de 0–23 h."
        checked={config.hour12}
        onChange={(hour12) => onChange({ ...config, hour12 })}
      />
      <Toggle
        label="Mostrar segundos"
        hint="No analógico, mostra o ponteiro dos segundos."
        checked={config.seconds}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
    </>
  );
}
