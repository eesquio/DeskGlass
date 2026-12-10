import { lateNotice } from '@shared/recurrence';
import type { DueAlert } from '@widgets/data';

/** A partir de quanto atraso o aviso diz para quando era. */
export const LATE_NOTICE_MS = 60_000;

/** Título e texto da notificação de um alerta. */
export function notificationText(
  alert: DueAlert,
  lateMs: number,
  now: number,
  timeZone: string,
): { title: string; body: string } {
  const lines: string[] = [];
  if (lateMs > LATE_NOTICE_MS) lines.push(lateNotice(alert.at, now, timeZone));
  if (alert.body) lines.push(alert.body);
  return { title: alert.title, body: lines.join('\n') };
}
