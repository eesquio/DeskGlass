import { useSyncExternalStore } from 'react';
import type { EventChannels, InvokeChannels } from '@shared/ipc';

const api = window.deskglass;

type EventsOf<T> = {
  [K in keyof EventChannels]: EventChannels[K] extends [T] ? K : never;
}[keyof EventChannels];
type GettersOf<T> = {
  [K in keyof InvokeChannels]: InvokeChannels[K] extends { args: []; result: T } ? K : never;
}[keyof InvokeChannels];

/** Estado do principal compartilhado por todos os cards do documento (valor inicial + eventos). */
export function createLiveStore<T>(initial: T, getter: GettersOf<T>, event: EventsOf<T>): () => T {
  let state = initial;
  let received = 0;
  let started = false;
  const listeners = new Set<() => void>();
  const apply = (next: T) => {
    received++;
    state = next;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    if (!started) {
      started = true;
      // Os tipos acima garantem que o canal carrega T; o TypeScript não resolve o genérico.
      (api.on as (channel: string, listener: (value: T) => void) => void)(event, apply);
      const before = received;
      void (api.invoke as (channel: string) => Promise<T>)(getter).then((value) => {
        // Um evento que chegou antes da resposta é mais novo do que ela.
        if (received === before) apply(value);
      });
    }
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return () => useSyncExternalStore(subscribe, () => state);
}
