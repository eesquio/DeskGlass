import { describe, expect, it } from 'vitest';
import type { CardInstance } from '@shared/config';
import { applyRemindersOp, emptyReminders } from './logic';
import { dataDomain } from './main';

const SP = 'America/Sao_Paulo';
const now = Date.parse('2026-12-10T10:00Z');
const card = (id: string, widgetType: string) => ({ id, widgetType }) as CardInstance;
const doc = applyRemindersOp(
  emptyReminders(),
  {
    type: 'add',
    title: 'Remédio',
    notes: '',
    at: '2026-12-10T08:00',
    repeat: 'daily',
    sound: true,
  },
  { now, newId: () => 'r1' },
);

describe('domínio de lembretes', () => {
  it('só avisa enquanto existe um card de Lembretes (mesmo oculto)', () => {
    const ctx = (cards: CardInstance[]) => ({ cards, timeZone: SP, now });
    expect(dataDomain.alerts!(doc, ctx([card('c1', 'clock')]))).toEqual([]);
    const [alert] = dataDomain.alerts!(doc, ctx([card('c1', 'clock'), card('c2', 'reminders')]));
    expect(alert).toMatchObject({ title: 'Remédio', cardId: 'c2' });
  });

  it('arquivo antigo sem versão vira lista vazia; remover card não apaga lembretes', () => {
    const migrated = dataDomain.migrations.reduce<unknown>((d, m) => m.migrate(d), {});
    expect(dataDomain.schema.safeParse({ ...(migrated as object), schemaVersion: 1 }).success).toBe(
      true,
    );
    expect(dataDomain.removeCard).toBeUndefined();
  });
});
