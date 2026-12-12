import { useSyncExternalStore } from 'react';
import type { DriveStat, NetSample, SystemStats, SystemStatsStatus } from '@shared/systemStats';

/**
 * Leituras de disco e rede vindas do principal. Um só histórico (últimos 60 s) por documento,
 * compartilhado por todos os cards de Disco e rede.
 */
const api = window.deskglass;

export const HISTORY_SIZE = 60;

export interface SystemStatsView {
  status: SystemStatsStatus;
  drives: DriveStat[] | null;
  /** Amostras de rede, da mais antiga para a mais nova. */
  history: NetSample[];
}

let view: SystemStatsView = { status: 'idle', drives: null, history: [] };
const listeners = new Set<() => void>();
let started = false;
let received = 0;

function apply(stats: SystemStats): void {
  received++;
  const last = view.history.at(-1);
  const history =
    stats.net && stats.net.at !== last?.at
      ? [...view.history, stats.net].slice(-HISTORY_SIZE)
      : view.history;
  view = { status: stats.status, drives: stats.drives, history };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  if (!started) {
    started = true;
    api.on('system:stats', apply);
    const before = received;
    void api.invoke('system:get').then((initial) => {
      // Um evento que chegou antes da resposta é mais novo do que ela.
      if (received === before) apply(initial);
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSystemStats(): SystemStatsView {
  return useSyncExternalStore(subscribe, () => view);
}
