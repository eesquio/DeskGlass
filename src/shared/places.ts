import { z } from 'zod';

/** Cidade encontrada na busca (geocoding do Open-Meteo). */
export interface PlaceResult {
  name: string;
  /** Estado/região. */
  admin?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

export const placeQuerySchema = z.string().max(80);

/** "São Paulo, São Paulo, Brasil" sem repetir partes iguais. */
export function describePlace(place: Pick<PlaceResult, 'name' | 'admin' | 'country'>): string {
  const parts = [place.name, place.admin, place.country].filter(
    (p, i, all): p is string => !!p && all.indexOf(p) === i,
  );
  return parts.join(', ');
}
