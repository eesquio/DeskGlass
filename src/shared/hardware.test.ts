import { describe, expect, it } from 'vitest';
import { comparableSamples, hardwareState, type RawHardwareSample } from './hardware';

/** 1 s em unidades de 100 ns. */
const SECOND = 10_000_000;

const sample = (
  at: number,
  change: Partial<Omit<RawHardwareSample, 'at'>> = {},
): RawHardwareSample => ({
  at,
  cpu: { idle: 0, total: 0, temperature: 61 },
  gpu: { id: 'a', engines: [0, 0], temperature: 46.4 },
  memory: { totalBytes: 1000, availableBytes: 250 },
  ...change,
});

describe('hardwareState', () => {
  it('uso da CPU = parte não ociosa do tempo entre as duas leituras', () => {
    const next = sample(2000, { cpu: { idle: 30, total: 40, temperature: 61 } });
    expect(hardwareState(sample(0), next).cpu).toEqual({ usage: 25, temperature: 61 });
  });

  it('uso da GPU = o motor mais ocupado, como no Gerenciador de Tarefas', () => {
    const prev = sample(0, { gpu: { id: 'a', engines: [-5 * SECOND, 100], temperature: 46.4 } });
    const next = sample(2000, {
      gpu: { id: 'a', engines: [-4 * SECOND, 100 + SECOND / 2], temperature: 46.4 },
    });
    expect(hardwareState(prev, next).gpu).toEqual({ usage: 50, temperature: 46 });
  });

  it('nunca passa de 0–100', () => {
    const next = sample(1000, {
      cpu: { idle: 50, total: 40, temperature: null },
      gpu: { id: 'a', engines: [3 * SECOND, 0], temperature: null },
    });
    const state = hardwareState(sample(0), next);
    expect(state.cpu).toEqual({ usage: 0, temperature: null });
    expect(state.gpu).toEqual({ usage: 100, temperature: null });
  });

  it('memória em uso = total menos disponível, mesmo sem leitura anterior', () => {
    expect(hardwareState(null, sample(0)).memory).toEqual({ usedBytes: 750, totalBytes: 1000 });
  });

  it('sem leitura anterior comparável, o uso fica em branco e a temperatura aparece', () => {
    expect(hardwareState(null, sample(0)).cpu).toEqual({ usage: null, temperature: 61 });
    // O PC dormiu no meio.
    expect(hardwareState(sample(0), sample(60_000)).cpu.usage).toBeNull();
    expect(hardwareState(sample(0), sample(60_000)).gpu?.usage).toBeNull();
  });

  it('a placa trocou (ou sumiu) entre as leituras: não compara uma com a outra', () => {
    const other = sample(1000, { gpu: { id: 'b', engines: [SECOND], temperature: null } });
    expect(hardwareState(sample(0), other).gpu).toEqual({ usage: null, temperature: null });
    expect(hardwareState(sample(0), sample(1000, { gpu: null })).gpu).toBeNull();
  });
});

describe('comparableSamples', () => {
  it('só leituras em ordem e próximas', () => {
    expect(comparableSamples(sample(0), sample(2000))).toBe(true);
    expect(comparableSamples(sample(0), sample(0))).toBe(false);
    expect(comparableSamples(sample(2000), sample(0))).toBe(false);
    expect(comparableSamples(sample(0), sample(60_000))).toBe(false);
    expect(comparableSamples(null, sample(0))).toBe(false);
  });
});
