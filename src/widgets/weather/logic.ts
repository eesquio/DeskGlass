import type { WeatherData, WeatherDay, WeatherEntry } from '@shared/weather';

/** Lógica pura do widget Clima: descrições, unidades, dias, lua e avisos. */

export type TempUnit = 'c' | 'f';

export type WeatherIconKind =
  | 'sol'
  | 'lua'
  | 'sol-nuvem'
  | 'lua-nuvem'
  | 'nuvem'
  | 'nevoeiro'
  | 'garoa'
  | 'chuva'
  | 'neve'
  | 'trovoada';

const LABELS: Record<number, [string, WeatherIconKind | 'ceu' | 'poucas']> = {
  0: ['Céu limpo', 'ceu'],
  1: ['Poucas nuvens', 'poucas'],
  2: ['Parcialmente nublado', 'poucas'],
  3: ['Nublado', 'nuvem'],
  45: ['Nevoeiro', 'nevoeiro'],
  48: ['Nevoeiro com geada', 'nevoeiro'],
  51: ['Garoa fraca', 'garoa'],
  53: ['Garoa', 'garoa'],
  55: ['Garoa forte', 'garoa'],
  56: ['Garoa congelante', 'garoa'],
  57: ['Garoa congelante', 'garoa'],
  61: ['Chuva fraca', 'chuva'],
  63: ['Chuva', 'chuva'],
  65: ['Chuva forte', 'chuva'],
  66: ['Chuva congelante', 'chuva'],
  67: ['Chuva congelante', 'chuva'],
  71: ['Neve fraca', 'neve'],
  73: ['Neve', 'neve'],
  75: ['Neve forte', 'neve'],
  77: ['Grãos de neve', 'neve'],
  80: ['Pancadas de chuva fracas', 'chuva'],
  81: ['Pancadas de chuva', 'chuva'],
  82: ['Pancadas de chuva fortes', 'chuva'],
  85: ['Pancadas de neve', 'neve'],
  86: ['Pancadas de neve fortes', 'neve'],
  95: ['Trovoada', 'trovoada'],
  96: ['Trovoada com granizo', 'trovoada'],
  99: ['Trovoada com granizo', 'trovoada'],
};

/** Código WMO do Open-Meteo → texto em português e ícone. */
export function describeWeather(
  code: number,
  isDay: boolean,
): { label: string; icon: WeatherIconKind } {
  const [label, kind] = LABELS[code] ?? ['Tempo indefinido', 'nuvem'];
  if (kind === 'ceu') return { label, icon: isDay ? 'sol' : 'lua' };
  if (kind === 'poucas') return { label, icon: isDay ? 'sol-nuvem' : 'lua-nuvem' };
  return { label, icon: kind };
}

export function convertTemp(celsius: number, unit: TempUnit): number {
  return unit === 'f' ? (celsius * 9) / 5 + 32 : celsius;
}

/** "25°", "−4°" (sinal de menos tipográfico; −0 vira 0). */
export function formatTemp(celsius: number, unit: TempUnit): string {
  const r = Math.round(convertTemp(celsius, unit));
  if (r === 0) return '0°';
  return r < 0 ? `−${-r}°` : `${r}°`;
}

/** Vento acompanha a unidade escolhida: km/h com °C, mph com °F. */
export function formatWind(kmh: number, unit: TempUnit): string {
  return unit === 'f' ? `${Math.round(kmh / 1.609344)} mph` : `${Math.round(kmh)} km/h`;
}

// ---------- Dias ----------

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

/** "Hoje" para o primeiro dia; depois "Sex", "Sáb"… */
export function dayName(date: string, index: number): string {
  if (index === 0) return 'Hoje';
  const [y, m, d] = date.split('-').map(Number);
  const name = weekday.format(new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1))).replace('.', '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Dias a partir de hoje na cidade (um cache de ontem não mostra ontem como "Hoje"). */
export function upcomingDays(data: WeatherData, now: Date): WeatherDay[] {
  const today = new Date(now.getTime() + data.utcOffsetSeconds * 1000).toISOString().slice(0, 10);
  return data.days.filter((d) => d.date >= today);
}

/** "2026-12-10T05:12" → "05:12" (já está no horário da cidade). */
export function clockTime(localIso: string | null): string {
  return localIso ? localIso.slice(11, 16) : '—';
}

// ---------- Lua ----------

const SYNODIC_MONTH = 29.530588853;
/** Lua nova de referência: 6/1/2000 18:14 UTC. */
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** Fase da lua de 0 a 1: 0 nova, 0,25 quarto crescente, 0,5 cheia, 0,75 quarto minguante. */
export function moonPhase(date: Date): number {
  const days = (date.getTime() - KNOWN_NEW_MOON) / 86_400_000;
  const phase = (days / SYNODIC_MONTH) % 1;
  return phase < 0 ? phase + 1 : phase;
}

const MOON_NAMES = [
  'Lua nova',
  'Lua crescente',
  'Quarto crescente',
  'Crescente gibosa',
  'Lua cheia',
  'Minguante gibosa',
  'Quarto minguante',
  'Lua minguante',
] as const;

export function moonPhaseName(phase: number): string {
  return MOON_NAMES[Math.floor(phase * 8 + 0.5) % 8] ?? 'Lua nova';
}

/** Fração iluminada do disco (0 a 1). */
export function moonIllumination(phase: number): number {
  return (1 - Math.cos(2 * Math.PI * phase)) / 2;
}

// ---------- Avisos ----------

/** Aviso quando a última tentativa falhou e o card mostra o dado anterior. */
export function weatherNotice(entry: WeatherEntry, now: Date, timeZone?: string): string | null {
  if (!entry.error || !entry.data || entry.fetchedAt === null) return null;
  const prefix = entry.error === 'offline' ? 'Sem conexão.' : 'Open-Meteo indisponível.';
  const when = new Date(entry.fetchedAt);
  const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone });
  const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone });
  const sameDay = day.format(when) === day.format(now);
  return `${prefix} Dados de ${sameDay ? '' : `${day.format(when)}, `}${time.format(when)}`;
}
