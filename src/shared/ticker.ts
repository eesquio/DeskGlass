import { msUntilNext, type TickUnit } from './time';

export interface Ticker {
  /** Registra um callback chamado a cada virada de segundo ou de minuto. Retorna o cancelamento. */
  subscribe(unit: TickUnit, callback: () => void): () => void;
  /** Pausado, nenhum timer fica ativo (ex.: cards ocultos). Ao retomar, avisa todos na hora. */
  setPaused(paused: boolean): void;
  /** Avisa todos imediatamente (ex.: depois de suspensão ou mudança de horário). */
  refresh(): void;
}

/**
 * Um único timer para todos os relógios: alinhado ao segundo quando alguém precisa de
 * segundos, ao minuto quando só há assinantes de minuto, e nenhum quando não há ninguém.
 */
export function createTicker(clock: () => number = () => Date.now()): Ticker {
  const subscribers: Record<TickUnit, Set<() => void>> = { second: new Set(), minute: new Set() };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let paused = false;
  let lastMinute = Math.floor(clock() / 60_000);

  const notify = (unit: TickUnit) => {
    for (const callback of [...subscribers[unit]]) callback();
  };

  function stop(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  function schedule(): void {
    stop();
    if (paused) return;
    const unit: TickUnit | null = subscribers.second.size
      ? 'second'
      : subscribers.minute.size
        ? 'minute'
        : null;
    if (unit) timer = setTimeout(tick, msUntilNext(clock(), unit));
  }

  function tick(): void {
    timer = undefined;
    notify('second');
    const minute = Math.floor(clock() / 60_000);
    if (minute !== lastMinute) {
      lastMinute = minute;
      notify('minute');
    }
    schedule();
  }

  function notifyAll(): void {
    lastMinute = Math.floor(clock() / 60_000);
    notify('second');
    notify('minute');
  }

  return {
    subscribe(unit, callback) {
      subscribers[unit].add(callback);
      if (timer === undefined || unit === 'second') schedule();
      return () => {
        subscribers[unit].delete(callback);
        schedule();
      };
    },
    setPaused(value) {
      if (paused === value) return;
      paused = value;
      if (paused) {
        stop();
        return;
      }
      notifyAll();
      schedule();
    },
    refresh() {
      notifyAll();
      schedule();
    },
  };
}
