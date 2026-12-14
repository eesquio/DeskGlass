import { MAX_SAMPLE_GAP_MS } from './systemStats';

/**
 * CPU, GPU e memória: leituras cruas do helper nativo e o cálculo do uso (lógica pura, feita no
 * processo principal; os widgets recebem os valores prontos).
 */

/** Amostra crua do helper; `at` em ms de um relógio monotônico, contadores em 100 ns. */
export interface RawHardwareSample {
  at: number;
  cpu: { idle: number; total: number; temperature: number | null };
  /** Tempo ocupado de cada motor da placa (3D, cópia, vídeo…); null sem placa. */
  gpu: { id: string; engines: number[]; temperature: number | null } | null;
  memory: { totalBytes: number; availableBytes: number };
}

export interface ChipState {
  /** Uso de 0 a 100; null quando não há leitura anterior para comparar. */
  usage: number | null;
  /** Graus Celsius; null quando o PC não informa. */
  temperature: number | null;
}

export interface HardwareState {
  cpu: ChipState;
  gpu: ChipState | null;
  memory: { usedBytes: number; totalBytes: number };
}

/** Duas leituras servem para calcular o uso: em ordem e próximas (o PC não dormiu no meio). */
export function comparableSamples(
  prev: RawHardwareSample | null,
  next: RawHardwareSample,
): prev is RawHardwareSample {
  if (!prev) return false;
  const elapsed = next.at - prev.at;
  return elapsed > 0 && elapsed <= MAX_SAMPLE_GAP_MS;
}

const percent = (part: number, whole: number) =>
  whole > 0 ? Math.round(Math.min(1, Math.max(0, part / whole)) * 100) : null;

const degrees = (value: number | null) => (value === null ? null : Math.round(value));

/** Estado mostrado nos cards, a partir de duas leituras do helper. */
export function hardwareState(
  prev: RawHardwareSample | null,
  next: RawHardwareSample,
): HardwareState {
  const before = comparableSamples(prev, next) ? prev : null;
  const { cpu, gpu, memory } = next;

  let cpuUsage: number | null = null;
  if (before) {
    const total = cpu.total - before.cpu.total;
    cpuUsage = percent(total - (cpu.idle - before.cpu.idle), total);
  }

  let gpuUsage: number | null = null;
  const gpuBefore = before?.gpu;
  if (before && gpu && gpuBefore && gpuBefore.id === gpu.id) {
    // O motor mais ocupado dá o número do Gerenciador de Tarefas.
    const busiest = Math.max(0, ...gpu.engines.map((t, i) => t - (gpuBefore.engines[i] ?? t)));
    gpuUsage = percent(busiest, (next.at - before.at) * 10_000);
  }

  return {
    cpu: { usage: cpuUsage, temperature: degrees(cpu.temperature) },
    gpu: gpu && { usage: gpuUsage, temperature: degrees(gpu.temperature) },
    memory: {
      usedBytes: memory.totalBytes - memory.availableBytes,
      totalBytes: memory.totalBytes,
    },
  };
}
