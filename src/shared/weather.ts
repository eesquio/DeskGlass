import { z } from 'zod';

/** Dados de clima já convertidos do Open-Meteo (sempre em °C e km/h; o card converte). */

export const weatherCurrentSchema = z.object({
  /** Hora local da cidade, "AAAA-MM-DDTHH:MM". */
  time: z.string(),
  temperature: z.number(),
  apparentTemperature: z.number(),
  humidity: z.number(),
  /** Código WMO. */
  weatherCode: z.number(),
  isDay: z.boolean(),
  windSpeed: z.number(),
});

export const weatherDaySchema = z.object({
  /** "AAAA-MM-DD" no fuso da cidade. */
  date: z.string(),
  weatherCode: z.number(),
  max: z.number(),
  min: z.number(),
  /** Hora local da cidade; null onde o sol não nasce ou não se põe. */
  sunrise: z.string().nullable(),
  sunset: z.string().nullable(),
  precipitationProbability: z.number().nullable(),
});

export const weatherDataSchema = z.object({
  timezone: z.string(),
  utcOffsetSeconds: z.number(),
  current: weatherCurrentSchema,
  days: z.array(weatherDaySchema),
});

export type WeatherCurrent = z.infer<typeof weatherCurrentSchema>;
export type WeatherDay = z.infer<typeof weatherDaySchema>;
export type WeatherData = z.infer<typeof weatherDataSchema>;

export interface WeatherLocation {
  latitude: number;
  longitude: number;
}

/** 'offline': a requisição nem chegou; 'service': o Open-Meteo respondeu com erro ou lixo. */
export type WeatherErrorKind = 'offline' | 'service';

/** Estado do clima de uma cidade, como os renderers recebem. */
export interface WeatherEntry {
  key: string;
  data: WeatherData | null;
  /** Quando `data` foi obtido (ms desde 1970). */
  fetchedAt: number | null;
  /** Erro da última tentativa (o dado anterior continua valendo). */
  error: WeatherErrorKind | null;
  loading: boolean;
}

export type WeatherEntries = Record<string, WeatherEntry>;

/** Cidades a ~1 km de distância compartilham a mesma requisição. */
export function weatherKey({ latitude, longitude }: WeatherLocation): string {
  return `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
}
