import type { WeatherData } from '@shared/weather';

/** Dados de exemplo para a galeria e as miniaturas de um card ainda sem cidade. */
export function sampleWeather(now: Date): WeatherData {
  const day = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const codes = [2, 61, 3, 0, 1, 80, 2];
  const highs = [27, 24, 25, 29, 30, 26, 27];
  const lows = [18, 17, 17, 19, 20, 19, 18];
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    utcOffsetSeconds: -now.getTimezoneOffset() * 60,
    current: {
      time: `${day(0)}T${String(now.getHours()).padStart(2, '0')}:00`,
      temperature: 24.4,
      apparentTemperature: 25.6,
      humidity: 64,
      weatherCode: 2,
      isDay: now.getHours() >= 6 && now.getHours() < 18,
      windSpeed: 11,
    },
    days: codes.map((code, i) => ({
      date: day(i),
      weatherCode: code,
      max: highs[i] ?? 26,
      min: lows[i] ?? 18,
      sunrise: `${day(i)}T05:${String(12 + i).padStart(2, '0')}`,
      sunset: `${day(i)}T18:${String(46 + i).padStart(2, '0')}`,
      precipitationProbability: [20, 80, 45, 5, 10, 70, 30][i] ?? null,
    })),
  };
}
