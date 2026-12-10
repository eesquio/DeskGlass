import { describe, expect, it } from 'vitest';
import type { WeatherData, WeatherEntry } from '@shared/weather';
import {
  clockTime,
  dayName,
  describeWeather,
  formatTemp,
  formatWind,
  moonIllumination,
  moonPhase,
  moonPhaseName,
  upcomingDays,
  weatherNotice,
} from './logic';

/** Distância circular entre duas fases (0 e 1 são a mesma lua nova). */
const phaseDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 1;
  return Math.min(d, 1 - d);
};

describe('moonPhase', () => {
  it('11/1/2024 foi lua nova', () => {
    expect(phaseDistance(moonPhase(new Date('2024-01-11T11:57:00Z')), 0)).toBeLessThan(0.03);
  });

  it('25/1/2024 foi lua cheia', () => {
    expect(phaseDistance(moonPhase(new Date('2024-01-25T17:54:00Z')), 0.5)).toBeLessThan(0.03);
  });

  it('fica sempre entre 0 e 1, inclusive antes de 2000', () => {
    for (const iso of ['1990-05-01T00:00:00Z', '2026-12-10T21:00:00Z', '2100-01-01T00:00:00Z']) {
      const p = moonPhase(new Date(iso));
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(1);
    }
  });

  it('nomes em português', () => {
    expect(moonPhaseName(0)).toBe('Lua nova');
    expect(moonPhaseName(0.98)).toBe('Lua nova');
    expect(moonPhaseName(0.13)).toBe('Lua crescente');
    expect(moonPhaseName(0.25)).toBe('Quarto crescente');
    expect(moonPhaseName(0.37)).toBe('Crescente gibosa');
    expect(moonPhaseName(0.5)).toBe('Lua cheia');
    expect(moonPhaseName(0.62)).toBe('Minguante gibosa');
    expect(moonPhaseName(0.75)).toBe('Quarto minguante');
    expect(moonPhaseName(0.87)).toBe('Lua minguante');
  });

  it('parte iluminada', () => {
    expect(moonIllumination(0)).toBeCloseTo(0);
    expect(moonIllumination(0.25)).toBeCloseTo(0.5);
    expect(moonIllumination(0.5)).toBeCloseTo(1);
  });
});

describe('describeWeather', () => {
  it('céu limpo de dia e de noite', () => {
    expect(describeWeather(0, true)).toEqual({ label: 'Céu limpo', icon: 'sol' });
    expect(describeWeather(0, false)).toEqual({ label: 'Céu limpo', icon: 'lua' });
  });

  it('códigos WMO em português', () => {
    expect(describeWeather(2, true)).toEqual({ label: 'Parcialmente nublado', icon: 'sol-nuvem' });
    expect(describeWeather(3, true).label).toBe('Nublado');
    expect(describeWeather(45, true).icon).toBe('nevoeiro');
    expect(describeWeather(53, true)).toEqual({ label: 'Garoa', icon: 'garoa' });
    expect(describeWeather(65, true)).toEqual({ label: 'Chuva forte', icon: 'chuva' });
    expect(describeWeather(81, true)).toEqual({ label: 'Pancadas de chuva', icon: 'chuva' });
    expect(describeWeather(73, true).icon).toBe('neve');
    expect(describeWeather(95, true)).toEqual({ label: 'Trovoada', icon: 'trovoada' });
    expect(describeWeather(99, true).label).toBe('Trovoada com granizo');
  });

  it('código desconhecido não quebra', () => {
    expect(describeWeather(42, true)).toEqual({ label: 'Tempo indefinido', icon: 'nuvem' });
  });
});

describe('unidades', () => {
  it('°C e °F, arredondados, com sinal de menos tipográfico', () => {
    expect(formatTemp(25.1, 'c')).toBe('25°');
    expect(formatTemp(25.1, 'f')).toBe('77°');
    expect(formatTemp(-3.6, 'c')).toBe('−4°');
    expect(formatTemp(-0.4, 'c')).toBe('0°');
    expect(formatTemp(-40, 'f')).toBe('−40°');
  });

  it('vento em km/h ou mph', () => {
    expect(formatWind(9.8, 'c')).toBe('10 km/h');
    expect(formatWind(9.8, 'f')).toBe('6 mph');
  });
});

const data: WeatherData = {
  timezone: 'America/Sao_Paulo',
  utcOffsetSeconds: -10800,
  current: {
    time: '2026-12-10T18:00',
    temperature: 25.1,
    apparentTemperature: 27.4,
    humidity: 72,
    weatherCode: 3,
    isDay: true,
    windSpeed: 9.8,
  },
  days: ['2026-12-10', '2026-12-11', '2026-12-12'].map((date) => ({
    date,
    weatherCode: 3,
    max: 28,
    min: 19,
    sunrise: `${date}T05:12`,
    sunset: `${date}T18:46`,
    precipitationProbability: 40,
  })),
};

describe('dias', () => {
  it('nome do dia: hoje, depois o dia da semana abreviado', () => {
    expect(dayName('2026-12-10', 0)).toBe('Hoje');
    expect(dayName('2026-12-11', 1)).toBe('Sex');
    expect(dayName('2026-12-13', 3)).toBe('Dom');
  });

  it('cache de ontem começa a previsão no dia de hoje da cidade', () => {
    // 10/12 23:30 em São Paulo
    expect(upcomingDays(data, new Date('2026-12-11T02:30:00Z')).map((d) => d.date)).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
    // 11/12 00:30 em São Paulo
    expect(upcomingDays(data, new Date('2026-12-11T03:30:00Z')).map((d) => d.date)).toEqual([
      '2026-12-11',
      '2026-12-12',
    ]);
  });

  it('hora do nascer/pôr do sol no horário da cidade', () => {
    expect(clockTime('2026-12-10T05:12')).toBe('05:12');
  });
});

describe('weatherNotice', () => {
  const now = new Date('2026-12-10T21:00:00Z');
  const entry = (patch: Partial<WeatherEntry>): WeatherEntry => ({
    key: 'k',
    data,
    fetchedAt: new Date('2026-12-10T17:30:00Z').getTime(),
    error: null,
    loading: false,
    ...patch,
  });
  const tz = 'America/Sao_Paulo';

  it('sem erro, sem aviso', () => {
    expect(weatherNotice(entry({}), now, tz)).toBeNull();
  });

  it('sem conexão mostra a hora do último dado', () => {
    expect(weatherNotice(entry({ error: 'offline' }), now, tz)).toBe('Sem conexão. Dados de 14:30');
  });

  it('serviço com problema', () => {
    expect(weatherNotice(entry({ error: 'service' }), now, tz)).toBe(
      'Open-Meteo indisponível. Dados de 14:30',
    );
  });

  it('dado de outro dia mostra a data', () => {
    const old = entry({ error: 'offline', fetchedAt: new Date('2026-12-08T12:00:00Z').getTime() });
    expect(weatherNotice(old, now, tz)).toBe('Sem conexão. Dados de 08/12, 09:00');
  });
});
