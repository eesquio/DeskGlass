import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RawNetSample, SystemStats } from '@shared/systemStats';
import { HelperUnavailableError } from './helper';
import { DRIVES_EVERY_MS, NET_EVERY_MS, SystemStatsService } from './systemStats';

const drives = [{ name: 'C:\\', label: '', kind: 'fixed', totalBytes: 100, freeBytes: 40 }];

function fakeHelper() {
  let rx = 0;
  let at = 0;
  let available = true;
  const calls: string[] = [];
  const helper = {
    calls,
    setAvailable(on: boolean) {
      available = on;
    },
    request<T>(method: string): Promise<T> {
      calls.push(method);
      if (!available) return Promise.reject(new HelperUnavailableError('teste'));
      if (method === 'drives.list') return Promise.resolve(drives as T);
      rx += 1000;
      at += 1000;
      const sample: RawNetSample = {
        at,
        interfaces: [
          {
            id: 'eth',
            name: 'Ethernet',
            description: 'Placa',
            kind: 'ethernet',
            up: true,
            hasGateway: true,
            rxBytes: rx,
            txBytes: 0,
          },
        ],
      };
      return Promise.resolve(sample as T);
    },
  };
  return helper;
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('SystemStatsService', () => {
  it('inativo não chama o helper', async () => {
    const helper = fakeHelper();
    new SystemStatsService({ helper, onUpdate: () => {} });
    vi.advanceTimersByTime(10 * NET_EVERY_MS);
    await flush();
    expect(helper.calls).toEqual([]);
  });

  it('ao ativar lê discos e rede na hora; depois rede a cada segundo e discos a cada 30 s', async () => {
    const helper = fakeHelper();
    const updates: SystemStats[] = [];
    const service = new SystemStatsService({ helper, onUpdate: (s) => updates.push(s) });
    service.setActive(true);
    await flush();
    expect(helper.calls.sort()).toEqual(['drives.list', 'net.sample']);
    expect(service.get()).toMatchObject({ status: 'ok', drives });

    helper.calls.length = 0;
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(NET_EVERY_MS);
      await flush();
    }
    expect(helper.calls).toEqual(['net.sample', 'net.sample', 'net.sample']);
    // Da segunda amostra em diante já há velocidade: 1000 bytes por 1000 ms.
    expect(service.get().net?.interfaces[0]?.rxPerSec).toBe(1000);

    helper.calls.length = 0;
    vi.advanceTimersByTime(DRIVES_EVERY_MS);
    await flush();
    for (let i = 0; i < 30; i++) {
      vi.advanceTimersByTime(NET_EVERY_MS);
      await flush();
    }
    expect(helper.calls.filter((c) => c === 'drives.list').length).toBe(1);
    expect(updates.length).toBeGreaterThan(3);
  });

  it('desativar para as leituras', async () => {
    const helper = fakeHelper();
    const service = new SystemStatsService({ helper, onUpdate: () => {} });
    service.setActive(true);
    await flush();
    service.setActive(false);
    helper.calls.length = 0;
    vi.advanceTimersByTime(10 * NET_EVERY_MS);
    await flush();
    expect(helper.calls).toEqual([]);
  });

  it('helper indisponível → status unavailable, sem exceção, e volta quando ele volta', async () => {
    const helper = fakeHelper();
    helper.setAvailable(false);
    const service = new SystemStatsService({ helper, onUpdate: () => {} });
    service.setActive(true);
    await flush();
    expect(service.get().status).toBe('unavailable');

    helper.setAvailable(true);
    vi.advanceTimersByTime(NET_EVERY_MS);
    await flush();
    expect(service.get().status).toBe('ok');
    // Os discos que faltaram são lidos assim que o helper volta.
    expect(service.get().drives).toEqual(drives);
  });
});
