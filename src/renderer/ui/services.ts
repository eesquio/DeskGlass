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
