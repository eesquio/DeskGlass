import { z } from 'zod';
import type { WeatherData, WeatherDay, WeatherLocation } from '@shared/weather';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CURRENT = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'weather_code',
  'is_day',
  'wind_speed_10m',
];
const DAILY = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'sunrise',
  'sunset',
  'precipitation_probability_max',
];

/** Previsão de 7 dias no fuso da cidade, sempre em °C e km/h (o card converte as unidades). */
export function forecastUrl({ latitude, longitude }: WeatherLocation): string {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(2),
    longitude: longitude.toFixed(2),
    current: CURRENT.join(','),
    daily: DAILY.join(','),
    timezone: 'auto',
    forecast_days: '7',
  });
  return `${FORECAST_URL}?${params.toString()}`;
}

const num = z.number();
const responseSchema = z.object({
  timezone: z.string(),
  utc_offset_seconds: num,
  current: z.object({
    time: z.string(),
    temperature_2m: num,
    apparent_temperature: num,
    relative_humidity_2m: num,
    weather_code: num,
    is_day: num,
    wind_speed_10m: num,
  }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(num.nullable()),
    temperature_2m_max: z.array(num.nullable()),
    temperature_2m_min: z.array(num.nullable()),
    sunrise: z.array(z.string().nullable()),
    sunset: z.array(z.string().nullable()),
    precipitation_probability_max: z.array(num.nullable()),
  }),
});

/** Converte a resposta do Open-Meteo. Formato inesperado → exceção (o serviço mantém o último dado). */
export function parseForecast(json: unknown): WeatherData {
  const r = responseSchema.parse(json);
  const d = r.daily;
  const n = d.time.length;
  const lists = [d.weather_code, d.temperature_2m_max, d.temperature_2m_min, d.sunrise, d.sunset];
  if (lists.some((l) => l.length !== n) || d.precipitation_probability_max.length !== n) {
    throw new Error('Resposta do Open-Meteo com listas diárias de tamanhos diferentes');
  }
  const days: WeatherDay[] = [];
  for (let i = 0; i < n; i++) {
    const code = d.weather_code[i];
    const max = d.temperature_2m_max[i];
    const min = d.temperature_2m_min[i];
    // Dias sem os dados principais (raro, no fim da previsão) são omitidos.
    if (code == null || max == null || min == null) continue;
    days.push({
      date: d.time[i] ?? '',
      weatherCode: code,
      max,
      min,
      sunrise: d.sunrise[i] ?? null,
      sunset: d.sunset[i] ?? null,
      precipitationProbability: d.precipitation_probability_max[i] ?? null,
    });
  }
  const c = r.current;
  return {
    timezone: r.timezone,
    utcOffsetSeconds: r.utc_offset_seconds,
    current: {
      time: c.time,
      temperature: c.temperature_2m,
      apparentTemperature: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      weatherCode: c.weather_code,
      isDay: c.is_day === 1,
      windSpeed: c.wind_speed_10m,
    },
    days,
  };
}
