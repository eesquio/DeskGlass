import { z } from 'zod';
import type { WidgetManifest } from '../manifest';

export const weatherPlaceSchema = z.object({
  /** Nome exibido no card. */
  name: z.string().max(40),
  /** "São Paulo, São Paulo, Brasil", para conferir no painel. */
  detail: z.string().max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const weatherConfigSchema = z.object({
  /** Escolhida pelo usuário; sem cidade o card pede uma. */
  location: weatherPlaceSchema.nullable(),
  unit: z.enum(['c', 'f']),
});

export type WeatherPlace = z.infer<typeof weatherPlaceSchema>;
export type WeatherConfig = z.infer<typeof weatherConfigSchema>;

export const manifest: WidgetManifest<WeatherConfig> = {
  id: 'weather',
  name: 'Clima',
  description:
    'Temperatura atual, previsão dos próximos dias, nascer e pôr do sol e fase da lua, pelo Open-Meteo.',
  icon: '⛅',
  size: {
    min: { width: 180, height: 110 },
    max: { width: 1000, height: 800 },
    default: { width: 300, height: 170 },
  },
  layouts: [
    { id: 'agora', name: 'Agora', size: { width: 300, height: 170 } },
    { id: 'detalhado', name: 'Detalhado', size: { width: 340, height: 260 } },
    { id: 'previsao', name: 'Previsão', size: { width: 460, height: 190 } },
    { id: 'completo', name: 'Completo', size: { width: 480, height: 340 } },
  ],
  defaultLayout: 'agora',
  configSchema: weatherConfigSchema,
  defaultConfig: { location: null, unit: 'c' },
};
