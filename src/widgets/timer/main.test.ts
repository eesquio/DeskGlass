import { describe, expect, it } from 'vitest';
import type { CardInstance } from '@shared/config';
import { emptyTimer } from './logic';
import { dataDomain } from './main';

const t0 = Date.parse('2026-12-10T12:00Z');
const card = (config: Record<string, unknown>) =>
  ({ id: 'c1', widgetType: 'timer', config }) as unknown as CardInstance;

describe('domínio do timer', () => {
  const doc = dataDomain.apply(
    dataDomain.defaults(),
    { cardId: 'c1', op: { type: 'start' } },
    {
      now: t0,
      newId: () => 'x',
    },
  );
  const ctx = (config: Record<string, unknown>) => ({
    cards: [card(config)],
    timeZone: 'UTC',
    now: t0,
  });

  it('usa a configuração do card (com os padrões no que faltar)', () => {
    const [alert] = dataDomain.alerts!(doc, ctx({ mode: 'timer', timerSeconds: 90 }));
    expect(alert).toMatchObject({ key: `c1|${t0 + 90_000}`, at: t0 + 90_000, cardId: 'c1' });
    expect(dataDomain.alerts!(doc, ctx({ mode: 'cronometro' }))).toEqual([]);
    // Configuração inválida: vale o padrão (Pomodoro de 25 min).
    expect(dataDomain.alerts!(doc, ctx({ mode: 'x' }))[0]?.at).toBe(t0 + 25 * 60_000);
  });

  it('disparar esgota o timer do card; o card não tem conteúdo a descrever', () => {
    const c = ctx({ mode: 'timer', timerSeconds: 90 });
    const [alert] = dataDomain.alerts!(doc, c);
    expect(dataDomain.fire!(doc, alert!.key, alert!.at, c).cards.c1?.status).toBe('done');
    expect(dataDomain.describeCard!(doc, 'c1', { cards: [] })).toBeNull();
    expect(dataDomain.schema.parse({ schemaVersion: 1, cards: { c1: emptyTimer() } })).toBeTruthy();
  });
});
