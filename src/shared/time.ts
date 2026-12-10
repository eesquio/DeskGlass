export type TickUnit = 'second' | 'minute';

const UNIT_MS: Record<TickUnit, number> = { second: 1000, minute: 60_000 };

/** Milissegundos até a próxima virada de segundo/minuto (nunca 0). */
export function msUntilNext(now: number, unit: TickUnit): number {
  const size = UNIT_MS[unit];
  return size - (((now % size) + size) % size);
}
