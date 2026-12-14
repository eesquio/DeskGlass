import { describe, expect, it, vi } from 'vitest';
import type { RawHardwareSample } from '@shared/hardware';
import { createHardwareReader, FIRST_GAP_MS } from './hardwareReader';

function setup() {
  let now = 0;
  const request = vi.fn(async () => {
    const sample: RawHardwareSample = {
      at: now,
      cpu: { idle: now / 2, total: now, temperature: 60 },
      gpu: null,
      memory: { totalBytes: 100, availableBytes: 40 },
    };
    return sample as never;
  });
  const wait = vi.fn(async (ms: number) => void (now += ms));
  return {
    request,
    wait,
    read: createHardwareReader({ request }, wait),
    pass: (ms: number) => (now += ms),
  };
}

describe('createHardwareReader', () => {
  it('a primeira leitura já traz o uso: lê duas vezes, com uma pausa curta', async () => {
    const { read, request, wait } = setup();
    expect((await read()).cpu).toEqual({ usage: 50, temperature: 60 });
    expect(request).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledExactlyOnceWith(FIRST_GAP_MS);
  });

  it('as seguintes comparam com a anterior, sem pausa', async () => {
    const { read, request, wait, pass } = setup();
    await read();
    pass(2000);
    expect((await read()).cpu.usage).toBe(50);
    expect(request).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(1);
  });

  it('depois de muito tempo parado, recomeça', async () => {
    const { read, wait, pass } = setup();
    await read();
    pass(60_000);
    expect((await read()).cpu.usage).toBe(50);
    expect(wait).toHaveBeenCalledTimes(2);
  });
});
