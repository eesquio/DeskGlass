import { useSyncExternalStore } from 'react';
import {
  weatherKey,
  type WeatherEntries,
  type WeatherEntry,
  type WeatherLocation,
} from '@shared/weather';
import type { PlaceResult } from '@shared/places';

/**
 * Serviços do processo principal disponíveis aos widgets (a rede só existe lá).
 * Widgets usam estas funções em vez de falar com `window.deskglass` diretamente.
 */
const api = window.deskglass;

/** Busca cidades pelo nome (geocoding do Open-Meteo). Rejeita sem conexão. */
export function searchPlaces(query: string): Promise<PlaceResult[]> {
  return api.invoke('places:search', query);
}

/** Abre as configurações já no card (ex.: "Escolher cidade" num card de clima). */
export function openCardSettings(cardId: string): void {
  void api.invoke('ui:open-settings', cardId);
}

// ---------- Clima ----------

let weather: WeatherEntries = {};
let weatherVersion = 0;
const weatherListeners = new Set<() => void>();
let weatherStarted = false;

function setWeather(next: WeatherEntries): void {
  weather = next;
  weatherVersion++;
  for (const listener of weatherListeners) listener();
}

function subscribeWeather(listener: () => void): () => void {
  if (!weatherStarted) {
    weatherStarted = true;
    api.on('weather:changed', setWeather);
    const before = weatherVersion;
    void api.invoke('weather:get').then((initial) => {
      // Um evento que chegou antes da resposta é mais novo do que ela.
      if (weatherVersion === before) setWeather(initial);
    });
  }
  weatherListeners.add(listener);
  return () => weatherListeners.delete(listener);
}

/** Clima da cidade (atualizado pelo processo principal); null se ainda não há registro. */
export function useWeather(location: WeatherLocation | null): WeatherEntry | null {
  const entries = useSyncExternalStore(subscribeWeather, () => weather);
  return location ? (entries[weatherKey(location)] ?? null) : null;
}
