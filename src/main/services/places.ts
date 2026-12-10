import { z } from 'zod';
import type { PlaceResult } from '@shared/places';
import { fetchJson, type FetchFn } from './http';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export function geocodingUrl(query: string): string {
  const params = new URLSearchParams({ name: query, count: '8', language: 'pt', format: 'json' });
  return `${GEOCODING_URL}?${params.toString()}`;
}

const resultSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().optional(),
  admin1: z.string().optional(),
  country: z.string().optional(),
});

const responseSchema = z.object({ results: z.array(z.unknown()).optional() });

export function parseGeocoding(json: unknown): PlaceResult[] {
  const { results = [] } = responseSchema.parse(json);
  const places: PlaceResult[] = [];
  for (const raw of results) {
    const r = resultSchema.safeParse(raw);
    if (!r.success || !r.data.timezone) continue;
    places.push({
      name: r.data.name,
      ...(r.data.admin1 && { admin: r.data.admin1 }),
      ...(r.data.country && { country: r.data.country }),
      latitude: r.data.latitude,
      longitude: r.data.longitude,
      timeZone: r.data.timezone,
    });
  }
  return places;
}

/** Busca cidades pelo nome. Buscas com menos de 2 letras não vão para a rede. */
export async function searchPlaces(fetchFn: FetchFn, query: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  return parseGeocoding(await fetchJson(fetchFn, geocodingUrl(q)));
}
