import type { DataDomain } from '../data';
import {
  REMINDERS_VERSION,
  applyRemindersOp,
  emptyReminders,
  fireReminder,
  reminderAlerts,
  remindersDocSchema,
  remindersOpSchema,
  type RemindersDoc,
  type RemindersOp,
} from './logic';

/**
 * \`data/reminders.json\`: os lembretes são do app todo (não de um card). Avisam enquanto existir
 * ao menos um card de Lembretes, mesmo com os cards ocultos; remover o último card só pausa os
 * avisos, sem apagar nada.
 */
export const dataDomain: DataDomain<RemindersDoc, RemindersOp> = {
  id: 'reminders',
  version: REMINDERS_VERSION,
  schema: remindersDocSchema,
  opSchema: remindersOpSchema,
  defaults: emptyReminders,
  migrations: [{ from: 0, migrate: () => ({ reminders: [] }) }],
  apply: applyRemindersOp,
  alerts(doc, ctx) {
    const card = ctx.cards.find((c) => c.widgetType === 'reminders');
    if (!card) return [];
    return reminderAlerts(doc, ctx).map((alert) => ({ ...alert, cardId: card.id }));
  },
  fire: (doc, key, firedAt) => fireReminder(doc, key, firedAt),
};
