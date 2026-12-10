import { useEffect, useState } from 'react';
import { createTicker } from '@shared/ticker';
import type { TickUnit } from '@shared/time';

/** Um ticker por renderer, compartilhado por todos os relógios. */
export const ticker = createTicker();

/** Hora atual, atualizada a cada virada de segundo ou de minuto. */
export function useNow(unit: TickUnit): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => ticker.subscribe(unit, () => setNow(new Date())), [unit]);
  return now;
}
