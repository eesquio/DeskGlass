import { useEffect, useState } from 'react';
import type { AppSnapshot } from '@shared/ipc';

const api = window.deskglass;

/** Estado do app vindo do processo principal, sempre atualizado. */
export function useSnapshot(): AppSnapshot | null {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  useEffect(() => {
    let alive = true;
    void api.invoke('state:get').then((initial) => {
      if (alive) setSnapshot((current) => current ?? initial);
    });
    const off = api.on('state:changed', setSnapshot);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return snapshot;
}
