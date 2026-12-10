import { join } from 'node:path';
import { z } from 'zod';
import {
  weatherDataSchema,
  weatherKey,
  type WeatherData,
  type WeatherEntries,
  type WeatherErrorKind,
  type WeatherLocation,
} from '@shared/weather';
import { createJsonRepository } from '../storage/jsonRepository';
import type { DocumentRepository, Logger } from '../storage/repository';
import { NetworkError, fetchJson, type FetchFn } from './http';
import { forecastUrl, parseForecast } from './openMeteo';

const MINUTE = 60_000;
/** Intervalo normal entre atualizações de uma cidade. */
export const REFRESH_MS = 30 * MINUTE;
const RETRY_FIRST_MS = MINUTE;
const RETRY_MAX_MS = 30 * MINUTE;

/** Espera após a n-ésima falha seguida: 1, 2, 4, 8, 16 e no máximo 30 min. */
export function retryDelay(failures: number): number {
  return Math.min(RETRY_FIRST_MS * 2 ** Math.max(0, failures - 1), RETRY_MAX_MS);
}

// ---------- Cache em disco (data/weather-cache.json) ----------

const WEATHER_CACHE_VERSION = 1;

const cachedWeatherSchema = z.object({
  key: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  fetchedAt: z.number(),
  data: weatherDataSchema,
});

export const weatherCacheSchema = z.object({
  schemaVersion: z.literal(WEATHER_CACHE_VERSION),
  entries: z.array(cachedWeatherSchema),
});

type CachedWeather = z.infer<typeof cachedWeatherSchema>;
export type WeatherCacheDocument = z.infer<typeof weatherCacheSchema>;

export function createWeatherCache(dataDir: string): DocumentRepository<WeatherCacheDocument> {
  return createJsonRepository<WeatherCacheDocument>({
    filePath: join(dataDir, 'data', 'weather-cache.json'),
    backupDir: join(dataDir, 'backups'),
    currentVersion: WEATHER_CACHE_VERSION,
    // v0 = arquivo sem schemaVersion (nunca publicado): começa vazio.
    migrations: [{ from: 0, migrate: () => ({ entries: [] }) }],
    schema: weatherCacheSchema,
    defaults: () => ({ schemaVersion: WEATHER_CACHE_VERSION, entries: [] }),
    // É só um cache: um backup basta.
    keepBackups: 1,
    debounceMs: 2000,
  });
}

// ---------- Serviço ----------

interface Slot {
  key: string;
  location: WeatherLocation;
  data: WeatherData | null;
  fetchedAt: number | null;
  error: WeatherErrorKind | null;
  failures: number;
  /** Próxima atualização (ms desde 1970, relógio de parede: sobrevive à suspensão). */
  nextAt: number;
  inFlight: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export interface WeatherServiceDeps {
  fetchFn: FetchFn;
  cache: DocumentRepository<WeatherCacheDocument>;
  onChange(entries: WeatherEntries): void;
  logger?: Logger;
}

/**
 * Clima das cidades usadas pelos cards: uma requisição por cidade (não por card), a cada
 * 30 min enquanto os cards estão visíveis. Falhas mantêm o último dado e tentam de novo com
 * espera crescente. O último dado de cada cidade fica em cache para abrir sem internet.
 */
export class WeatherService {
  private readonly slots = new Map<string, Slot>();
  private readonly cached = new Map<string, CachedWeather>();
  private active = true;
  private readonly logger: Logger;

  constructor(private readonly deps: WeatherServiceDeps) {
    this.logger = deps.logger ?? console;
  }

  async init(): Promise<void> {
    const doc = await this.deps.cache.load();
    for (const entry of doc.entries) this.cached.set(entry.key, entry);
  }

  /** Cidades em uso agora (de todos os cards de clima); repetidas são unificadas. */
  setLocations(locations: readonly WeatherLocation[]): void {
    const wanted = new Map(locations.map((l) => [weatherKey(l), l]));
    let changed = false;

    for (const [key, slot] of this.slots) {
      if (wanted.has(key)) continue;
      clearTimeout(slot.timer);
      this.slots.delete(key);
      this.cached.delete(key);
      changed = true;
    }

    const toFetch: Slot[] = [];
    for (const [key, location] of wanted) {
      if (this.slots.has(key)) continue;
      const cached = this.cached.get(key);
      const slot: Slot = {
        key,
        location,
        data: cached?.data ?? null,
        fetchedAt: cached?.fetchedAt ?? null,
        error: null,
        failures: 0,
        nextAt: cached ? cached.fetchedAt + REFRESH_MS : Date.now(),
        inFlight: false,
        timer: undefined,
      };
      this.slots.set(key, slot);
      changed = true;
      // Cidade sem dado nenhum é buscada já, mesmo com os cards ocultos (a pré-visualização mostra).
      if (slot.data) this.schedule(slot);
      else toFetch.push(slot);
    }

    if (changed) {
      this.persist();
      this.emit();
    }
    for (const slot of toFetch) void this.fetch(slot);
  }

  /** Cards visíveis: atualiza; ocultos: nenhuma requisição periódica. */
  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    for (const slot of this.slots.values()) this.schedule(slot);
  }

  /** Voltou da suspensão ou desbloqueou: quem estava falhando tenta já; os demais seguem a agenda. */
  wake(): void {
    const now = Date.now();
    for (const slot of this.slots.values()) {
      if (slot.failures > 0) slot.nextAt = now;
      this.schedule(slot);
    }
  }

  entries(): WeatherEntries {
    const result: WeatherEntries = {};
    for (const s of this.slots.values()) {
      result[s.key] = {
        key: s.key,
        data: s.data,
        fetchedAt: s.fetchedAt,
        error: s.error,
        loading: s.inFlight,
      };
    }
    return result;
  }

  flush(): Promise<void> {
    return this.deps.cache.flush();
  }

  dispose(): void {
    for (const slot of this.slots.values()) clearTimeout(slot.timer);
  }

  private schedule(slot: Slot): void {
    clearTimeout(slot.timer);
    slot.timer = undefined;
    if (!this.active || slot.inFlight) return;
    slot.timer = setTimeout(() => void this.fetch(slot), Math.max(0, slot.nextAt - Date.now()));
  }

  private async fetch(slot: Slot): Promise<void> {
    if (slot.inFlight) return;
    clearTimeout(slot.timer);
    slot.timer = undefined;
    slot.inFlight = true;
    this.emit();

    let data: WeatherData | null = null;
    let error: unknown = null;
    try {
      data = parseForecast(await fetchJson(this.deps.fetchFn, forecastUrl(slot.location)));
    } catch (e) {
      error = e;
    }
    slot.inFlight = false;
    // A cidade saiu de uso enquanto a requisição estava no ar.
    if (this.slots.get(slot.key) !== slot) return;

    const now = Date.now();
    if (data) {
      Object.assign(slot, { data, fetchedAt: now, error: null, failures: 0 });
      slot.nextAt = now + REFRESH_MS;
      this.cached.set(slot.key, { key: slot.key, ...slot.location, fetchedAt: now, data });
      this.persist();
    } else {
      slot.failures += 1;
      slot.error = error instanceof NetworkError ? 'offline' : 'service';
      slot.nextAt = now + retryDelay(slot.failures);
      this.logger.warn(`Clima de ${slot.key}: falha ${slot.failures}`, error);
    }
    this.emit();
    this.schedule(slot);
  }

  private persist(): void {
    const entries = [...this.cached.values()].filter((c) => this.slots.has(c.key));
    this.deps.cache.save({ schemaVersion: WEATHER_CACHE_VERSION, entries });
  }

  private emit(): void {
    this.deps.onChange(this.entries());
  }
}
