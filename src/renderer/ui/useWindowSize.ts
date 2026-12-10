import { useEffect, useState } from 'react';
import type { Size } from '@shared/types';

/** Tamanho interno (DIP) de uma janela — a do card, não a do host. */
export function useWindowSize(win: Window): Size {
  const [size, setSize] = useState<Size>(() => ({
    width: win.innerWidth,
    height: win.innerHeight,
  }));
  useEffect(() => {
    const update = () => setSize({ width: win.innerWidth, height: win.innerHeight });
    win.addEventListener('resize', update);
    return () => win.removeEventListener('resize', update);
  }, [win]);
  return size;
}
