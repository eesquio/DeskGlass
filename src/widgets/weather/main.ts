import type { CardInstance } from '@shared/config';
import type { WeatherLocation } from '@shared/weather';
import { resolveWidgetConfig } from '../config';
import { manifest } from './manifest';

/** Cidades usadas pelos cards de clima (lido pelo processo principal para o serviço de clima). */
export function weatherLocations(cards: readonly CardInstance[]): WeatherLocation[] {
  const locations: WeatherLocation[] = [];
  for (const card of cards) {
    if (card.widgetType !== manifest.id) continue;
    const { location } = resolveWidgetConfig(manifest, card.config);
    if (location) locations.push({ latitude: location.latitude, longitude: location.longitude });
  }
  return locations;
}
