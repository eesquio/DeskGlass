import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { forecastUrl, parseForecast } from './openMeteo';

/** Resposta real do Open-Meteo para São Paulo (10/12/2026). */
const fixture: unknown = JSON.parse(
  readFileSync(join(__dirname, 'fixtures', 'forecast-sao-paulo.json'), 'utf8'),
);

describe('forecastUrl', () => {
  it('pede atual, diária e fuso automático, sempre em °C e km/h', () => {
    const url = new URL(forecastUrl({ latitude: -23.5475, longitude: -46.63611 }));
    expect(url.protocol).toBe('https:');
    expect(url.host).toBe('api.open-meteo.com');
    expect(url.pathname).toBe('/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('-23.55');
    expect(url.searchParams.get('longitude')).toBe('-46.64');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('current')).toContain('temperature_2m');
    expect(url.searchParams.get('daily')).toContain('sunrise');
    expect(url.searchParams.get('temperature_unit')).toBeNull();
  });
});

describe('parseForecast', () => {
  it('aceita a resposta real', () => {
    const data = parseForecast(fixture);
    expect(data.timezone).toBe('America/Sao_Paulo');
    expect(data.utcOffsetSeconds).toBe(-10800);
    expect(data.current).toEqual({
      time: '2026-12-10T18:00',
      temperature: 25.1,
      apparentTemperature: 27.4,
      humidity: 72,
      weatherCode: 3,
      isDay: true,
      windSpeed: 9.8,
    });
    expect(data.days).toHaveLength(7);
    expect(data.days[0]).toEqual({
      date: '2026-12-10',
      weatherCode: 53,
      max: 25.9,
      min: 19.6,
      sunrise: '2026-12-10T05:12',
      sunset: '2026-12-10T18:46',
      precipitationProbability: 88,
    });
  });

  it('recusa formato inválido', () => {
    expect(() => parseForecast({})).toThrow();
    expect(() => parseForecast({ ...(fixture as object), current: { time: 1 } })).toThrow();
    expect(() => parseForecast('<html>')).toThrow();
  });

  it('dias com listas de tamanhos diferentes são recusados', () => {
    const broken = structuredClone(fixture) as { daily: { time: string[] } };
    broken.daily.time.pop();
    expect(() => parseForecast(broken)).toThrow();
  });

  it('probabilidade de chuva ausente vira null', () => {
    const partial = structuredClone(fixture) as {
      daily: { precipitation_probability_max: (number | null)[] };
    };
    partial.daily.precipitation_probability_max[6] = null;
    expect(parseForecast(partial).days[6]?.precipitationProbability).toBeNull();
  });
});
