import type { ChipState, HardwareState } from '@shared/hardware';
import type { HardwareConfig } from './manifest';

export interface HardwareRow {
  id: 'cpu' | 'gpu' | 'memory';
  label: string;
  /** Temperatura ou tamanho em uso; ausente quando não foi escolhida. */
  info?: string;
  /** Uso de 0 a 100; null = sem leitura; ausente quando não foi escolhido. */
  usage?: number | null;
}

const GB = 1024 ** 3;

/** "15,5 de 63,6 GB", nos mesmos GB do Gerenciador de Tarefas. */
export function formatMemory({ usedBytes, totalBytes }: HardwareState['memory']): string {
  const gb = (bytes: number) =>
    (bytes / GB).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${gb(usedBytes)} de ${gb(totalBytes)} GB`;
}

/** Linhas do card: só o que a pessoa escolheu mostrar. */
export function hardwareRows(state: HardwareState, show: HardwareConfig['show']): HardwareRow[] {
  const rows: HardwareRow[] = [];
  const chip = (
    id: 'cpu' | 'gpu',
    label: string,
    value: ChipState | null,
    temp: boolean,
    usage: boolean,
  ) => {
    if (!temp && !usage) return;
    const degrees = value?.temperature ?? null;
    rows.push({
      id,
      label,
      ...(temp && { info: degrees === null ? '—' : `${degrees} °C` }),
      ...(usage && { usage: value?.usage ?? null }),
    });
  };
  chip('cpu', 'CPU', state.cpu, show.cpuTemp, show.cpuUsage);
  chip('gpu', 'GPU', state.gpu, show.gpuTemp, show.gpuUsage);
  if (show.memory) {
    const { usedBytes, totalBytes } = state.memory;
    rows.push({
      id: 'memory',
      label: 'Memória',
      info: formatMemory(state.memory),
      usage: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : null,
    });
  }
  return rows;
}
