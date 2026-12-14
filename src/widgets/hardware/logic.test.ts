import { describe, expect, it } from 'vitest';
import type { HardwareState } from '@shared/hardware';
import { formatMemory, hardwareRows } from './logic';
import { manifest } from './manifest';

const GB = 1024 ** 3;
const state: HardwareState = {
  cpu: { usage: 23, temperature: 61 },
  gpu: { usage: 4, temperature: 46 },
  memory: { usedBytes: 16 * GB, totalBytes: 64 * GB },
};
const all = manifest.defaultConfig.show;
const none = { cpuTemp: false, cpuUsage: false, gpuTemp: false, gpuUsage: false, memory: false };

describe('hardwareRows', () => {
  it('por padrão mostra CPU, GPU e memória, com tudo', () => {
    expect(hardwareRows(state, all)).toEqual([
      { id: 'cpu', label: 'CPU', info: '61 °C', usage: 23 },
      { id: 'gpu', label: 'GPU', info: '46 °C', usage: 4 },
      { id: 'memory', label: 'Memória', info: '16,0 de 64,0 GB', usage: 25 },
    ]);
  });

  it('só o que foi escolhido: temperatura sem uso, uso sem temperatura', () => {
    expect(hardwareRows(state, { ...none, cpuTemp: true, gpuUsage: true })).toEqual([
      { id: 'cpu', label: 'CPU', info: '61 °C' },
      { id: 'gpu', label: 'GPU', usage: 4 },
    ]);
    expect(hardwareRows(state, none)).toEqual([]);
  });

  it('sensor ou placa ausente vira "—", sem inventar zero', () => {
    const missing = { ...state, cpu: { usage: null, temperature: null }, gpu: null };
    expect(hardwareRows(missing, all).slice(0, 2)).toEqual([
      { id: 'cpu', label: 'CPU', info: '—', usage: null },
      { id: 'gpu', label: 'GPU', info: '—', usage: null },
    ]);
  });
});

it('memória em GB como no Gerenciador de Tarefas (base 1024)', () => {
  expect(formatMemory({ usedBytes: 16_696_360_960, totalBytes: 68_313_767_936 })).toBe(
    '15,5 de 63,6 GB',
  );
});
