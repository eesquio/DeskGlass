import { z } from 'zod';
import type { WidgetManifest } from '../manifest';
import { isValidTimeZone } from './logic';

export const MAX_PLACES = 2;

export const worldPlaceSchema = z.object({
  /** Nome escolhido pelo usuário. */
  name: z.string().max(30),
  timeZone: z.string().refine(isValidTimeZone, 'Fuso horário desconhecido'),
  /** Coordenadas (da busca de cidades) para dia/noite exatos; sem elas, 6h–18h. */
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
});

export const worldClockConfigSchema = z.object({
  hour12: z.boolean(),
  /** Nome do horário local (o fuso é o do Windows). */
  localName: z.string().max(30),
  /** Cidade do horário local (opcional), só para dia/noite exatos. */
  localLatitude: z.number().min(-90).max(90).nullable(),
  localLongitude: z.number().min(-180).max(180).nullable(),
  places: z.array(worldPlaceSchema).max(MAX_PLACES),
});

export type WorldPlace = z.infer<typeof worldPlaceSchema>;
export type WorldClockConfig = z.infer<typeof worldClockConfigSchema>;

export const manifest: WidgetManifest<WorldClockConfig> = {
  id: 'world-clock',
  name: 'Relógio mundial',
  description: 'Hora local e de até duas outras cidades, com indicação de dia e noite.',
  icon: '🌍',
  size: {
    min: { width: 200, height: 90 },
    max: { width: 1200, height: 800 },
    default: { width: 320, height: 210 },
  },
  layouts: [
    { id: 'lista', name: 'Lista', size: { width: 320, height: 210 } },
    { id: 'colunas', name: 'Colunas', size: { width: 480, height: 150 } },
    { id: 'analogicos', name: 'Analógicos', size: { width: 480, height: 210 } },
  ],
  defaultLayout: 'lista',
  configSchema: worldClockConfigSchema,
  defaultConfig: {
    hour12: false,
    localName: 'Local',
    localLatitude: null,
    localLongitude: null,
    places: [
      { name: 'Nova York', timeZone: 'America/New_York', latitude: 40.71, longitude: -74.01 },
      { name: 'Tóquio', timeZone: 'Asia/Tokyo', latitude: 35.69, longitude: 139.69 },
    ],
  },
};
