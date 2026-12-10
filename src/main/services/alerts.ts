import { Notification } from 'electron';
import { systemTimeZone } from '@shared/recurrence';
import type { DueAlert } from '@widgets/data';
import { notificationText } from './alertText';

// Sem referência, o coletor de lixo pode descartar a notificação e o clique se perde.
const alive = new Set<Notification>();

/**
 * Notificação nativa do Windows, sempre silenciosa: o som (opcional por lembrete ou timer) é o
 * sinal do DeskGlass, tocado pelo host, igual em todos os avisos.
 */
export function showAlertNotification(
  alert: DueAlert,
  lateMs: number,
  icon: string,
  onClick: () => void,
): void {
  if (!Notification.isSupported()) {
    console.warn('Notificações não suportadas neste sistema:', alert.title);
    return;
  }
  const text = notificationText(alert, lateMs, Date.now(), systemTimeZone());
  const notification = new Notification({
    title: text.title,
    body: text.body,
    icon,
    silent: true,
    // Fica na tela até a pessoa fechar: um lembrete não deve sumir sozinho.
    timeoutType: 'never',
  });
  alive.add(notification);
  const release = () => alive.delete(notification);
  notification.on('click', () => {
    release();
    onClick();
  });
  notification.on('close', release);
  notification.on('failed', (_e, error) => {
    release();
    console.warn('Falha ao mostrar a notificação:', error);
  });
  notification.show();
}
