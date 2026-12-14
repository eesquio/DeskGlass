import { Toggle } from '@ui/controls';
import { useHardware } from '@ui/hardware';
import type { ConfigPanelProps } from '../types';
import type { HardwareConfig } from './manifest';
import '@ui/panelList.css';

const ITEMS: { key: keyof HardwareConfig['show']; label: string }[] = [
  { key: 'cpuTemp', label: 'Temperatura da CPU' },
  { key: 'cpuUsage', label: 'Uso da CPU' },
  { key: 'gpuTemp', label: 'Temperatura da GPU' },
  { key: 'gpuUsage', label: 'Uso da GPU' },
  { key: 'memory', label: 'Memória RAM' },
];

export function HardwareConfigPanel({ config, onChange }: ConfigPanelProps<HardwareConfig>) {
  const { value } = useHardware();
  const hints: Partial<Record<keyof HardwareConfig['show'], string>> = {
    ...(value?.cpu.temperature === null && {
      cpuTemp: 'Este PC não informa a temperatura da CPU sem um driver extra; o card mostra “—”.',
    }),
    ...(value &&
      (value.gpu?.temperature ?? null) === null && {
        gpuTemp: 'A placa de vídeo deste PC não informa a temperatura; o card mostra “—”.',
      }),
  };
  return (
    <section className="dg-plist" aria-label="O que mostrar">
      <div className="dg-plist__head">
        <h3>O que mostrar</h3>
      </div>
      {ITEMS.map(({ key, label }) => (
        <Toggle
          key={key}
          label={label}
          hint={hints[key]}
          checked={config.show[key]}
          onChange={(on) => onChange({ ...config, show: { ...config.show, [key]: on } })}
        />
      ))}
    </section>
  );
}
