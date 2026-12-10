export interface ClockFormatOptions {
  hour12: boolean;
  seconds: boolean;
}

export interface ClockParts {
  hours: string;
  minutes: string;
  seconds?: string;
  period?: 'AM' | 'PM';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Partes do horário local. 12h: sem zero à esquerda nas horas; 0h vira 12 AM. */
export function formatClock(date: Date, options: ClockFormatOptions): ClockParts {
  const h = date.getHours();
  const parts: ClockParts = {
    hours: options.hour12 ? String(h % 12 || 12) : pad(h),
    minutes: pad(date.getMinutes()),
  };
  if (options.seconds) parts.seconds = pad(date.getSeconds());
  if (options.hour12) parts.period = h < 12 ? 'AM' : 'PM';
  return parts;
}

/** Ângulos dos ponteiros em graus, a partir das 12h, no sentido horário. */
export function analogAngles(date: Date): { hour: number; minute: number; second: number } {
  const s = date.getSeconds();
  const m = date.getMinutes();
  return {
    hour: (date.getHours() % 12) * 30 + m * 0.5 + s / 120,
    minute: m * 6 + s * 0.1,
    second: s * 6,
  };
}
