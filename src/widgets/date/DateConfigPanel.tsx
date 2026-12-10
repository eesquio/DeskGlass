import { Segmented, Toggle } from '@ui/controls';
import type { ConfigPanelProps } from '../types';
import type { DateConfig } from './manifest';

const WEEK_START = [
  { value: '0', label: 'Domingo' },
  { value: '1', label: 'Segunda-feira' },
] as const;

export function DateConfigPanel({ config, onChange }: ConfigPanelProps<DateConfig>) {
  return (
    <>
      <Toggle
        label="Mostrar número da semana"
        hint="Semana ISO 8601, no calendário e no modelo Dia e semana."
        checked={config.showWeekNumber}
        onChange={(showWeekNumber) => onChange({ ...config, showWeekNumber })}
      />
      <Toggle
        label="Destacar o dia de hoje"
        hint="No calendário mensal."
        checked={config.highlightToday}
        onChange={(highlightToday) => onChange({ ...config, highlightToday })}
      />
      <Segmented
        label="A semana começa no"
        value={String(config.weekStartsOn) as '0' | '1'}
        options={WEEK_START}
        onChange={(v) => onChange({ ...config, weekStartsOn: v === '1' ? 1 : 0 })}
      />
    </>
  );
}
