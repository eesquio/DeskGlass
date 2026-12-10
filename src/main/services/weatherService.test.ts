import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeatherEntries } from '@shared/weather';
import type { DocumentRepository } from '../storage/repository';
import type { FetchFn } from './http';
import { parseForecast } from './openMeteo';
import { WeatherService, type WeatherCacheDocument } from './weatherService';

const fixture: unknown = JSON.parse(
  readFileSync(join(__dirname, 'fixtures', 'forecast-sao-paulo.json'), 'utf8'),
);
const SP = { latitude: -23.5475, longitude: -46.63611 };
const SP_KEY = '-23.55,-46.64';
const MIN = 60_000;

const ok = () => Promise.resolve({ ok: true, status: 200, json: async () => fixture });
const offline = () => Promise.reject(new TypeError('net::ERR_INTERNET_DISCONNECTED'));

function memoryCache(initial?: WeatherCacheDocument) {
  let doc: WeatherCacheDocument = initial ?? { schemaVersion: 1, entries: [] };
  const repo: DocumentRepository<WeatherCacheDocument> & { saved: () => WeatherCacheDocument } = {
    readOnly: false,
    load: async () => doc,
    save: (d) => {
      doc = d;
    },
    flush: async () => {},
    saved: () => doc,
  };
  return repo;
}

async function setup(fetchFn: FetchFn, cache = memoryCache()) {
  const changes: WeatherEntries[] = [];
  const service = new WeatherService({ fetchFn, cache, onChange: (e) => changes.push(e) });
  await service.init();
  return { service, cache, changes };
}

/** Deixa as promessas pendentes (fetch, json) terminarem. */
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T21:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('WeatherService', () => {
  it('dois cards na mesma cidade → uma requisição', async () => {
    const fetchFn = vi.fn(ok);
    const { service } = await setup(fetchFn);
    service.setLocations([SP, { latitude: -23.5491, longitude: -46.6388 }]);
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(service.entries()[SP_KEY]?.data?.current.temperature).toBe(25.1);
  });

  it('sucesso grava o cache e agenda a próxima atualização em 30 min', async () => {
    const fetchFn = vi.fn(ok);
    const { service, cache } = await setup(fetchFn);
    service.setLocations([SP]);
    await settle();
    expect(cache.saved().entries).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(29 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('falha mantém o último dado e tenta de novo com espera crescente (1, 2, 4… até 30 min)', async () => {
    const cached = {
      key: SP_KEY,
      ...SP,
      fetchedAt: Date.now() - 45 * MIN,
      data: parseForecast(fixture),
    };
    const fetchFn = vi.fn(offline);
    const { service } = await setup(fetchFn, memoryCache({ schemaVersion: 1, entries: [cached] }));
    service.setLocations([SP]);
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const entry = service.entries()[SP_KEY];
    expect(entry?.data?.current.temperature).toBe(25.1);
    expect(entry?.fetchedAt).toBe(cached.fetchedAt);
    expect(entry?.error).toBe('offline');

    const calls = [1, 2, 4, 8, 16, 30, 30];
    let expected = 1;
    for (const wait of calls) {
      await vi.advanceTimersByTimeAsync(wait * MIN - 1000);
      expect(fetchFn).toHaveBeenCalledTimes(expected);
      await vi.advanceTimersByTimeAsync(1000);
      expect(fetchFn).toHaveBeenCalledTimes(++expected);
    }
  });

  it('resposta inválida ou erro HTTP é erro do serviço, sem perder o dado', async () => {
    const fetchFn = vi
      .fn<FetchFn>()
      .mockImplementationOnce(ok)
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ nada: 1 }) })
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    const { service } = await setup(fetchFn);
    service.setLocations([SP]);
    await settle();
    await vi.advanceTimersByTimeAsync(30 * MIN);
    expect(service.entries()[SP_KEY]?.error).toBe('service');
    await vi.advanceTimersByTimeAsync(1 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(service.entries()[SP_KEY]?.error).toBe('service');
    expect(service.entries()[SP_KEY]?.data?.current.temperature).toBe(25.1);
  });

  it('cache recente ao iniciar não gera requisição', async () => {
    const cached = {
      key: SP_KEY,
      ...SP,
      fetchedAt: Date.now() - 10 * MIN,
      data: parseForecast(fixture),
    };
    const fetchFn = vi.fn(ok);
    const { service } = await setup(fetchFn, memoryCache({ schemaVersion: 1, entries: [cached] }));
    service.setLocations([SP]);
    await settle();
    expect(fetchFn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(20 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('com os cards ocultos não atualiza; ao mostrar, atualiza o que venceu', async () => {
    const fetchFn = vi.fn(ok);
    const { service } = await setup(fetchFn);
    service.setLocations([SP]);
    await settle();
    service.setActive(false);
    await vi.advanceTimersByTimeAsync(5 * 60 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    service.setActive(true);
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('cidade nova é buscada uma vez mesmo com os cards ocultos (pré-visualização)', async () => {
    const fetchFn = vi.fn(ok);
    const { service } = await setup(fetchFn);
    service.setActive(false);
    service.setLocations([SP]);
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * 60 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('cidade removida deixa de ser atualizada e sai do cache', async () => {
    const fetchFn = vi.fn(ok);
    const { service, cache } = await setup(fetchFn);
    service.setLocations([SP]);
    await settle();
    service.setLocations([]);
    await vi.advanceTimersByTimeAsync(2 * 60 * MIN);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(service.entries()).toEqual({});
    expect(cache.saved().entries).toHaveLength(0);
  });

  it('ao acordar (suspensão), tenta de novo na hora quem estava falhando', async () => {
    const fetchFn = vi.fn<FetchFn>().mockImplementationOnce(offline).mockImplementation(ok);
    const { service } = await setup(fetchFn);
    service.setLocations([SP]);
    await settle();
    expect(service.entries()[SP_KEY]?.error).toBe('offline');
    service.wake();
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(service.entries()[SP_KEY]?.error).toBeNull();
  });

  it('avisa os renderers a cada mudança, com "buscando" durante a requisição', async () => {
    const { service, changes } = await setup(vi.fn(ok));
    service.setLocations([SP]);
    expect(changes.at(-1)?.[SP_KEY]?.loading).toBe(true);
    await settle();
    expect(changes.at(-1)?.[SP_KEY]).toMatchObject({ loading: false, error: null });
  });
});
