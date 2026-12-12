import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { CardInstance } from '@shared/config';
import { definePerCardDomain } from './data';

/** Domínio de exemplo: um contador por card. */
const counter = definePerCardDomain({
  id: 'contador',
  version: 1,
  content: z.object({ value: z.number().int() }),
  emptyContent: () => ({ value: 0 }),
  op: z.discriminatedUnion('type', [
    z.object({ type: z.literal('inc') }),
    z.object({ type: z.literal('noop') }),
  ]),
  apply: (content, op) => (op.type === 'inc' ? { value: content.value + 1 } : content),
  describe: (content) => (content.value > 0 ? `contador em ${content.value}` : null),
});
const ctx = { now: 0, newId: () => 'x' };

describe('definePerCardDomain', () => {
  it('padrão: nenhum card, com schemaVersion', () => {
    expect(counter.defaults()).toEqual({ schemaVersion: 1, cards: {} });
    expect(counter.schema.parse(counter.defaults())).toEqual({ schemaVersion: 1, cards: {} });
  });

  it('operação cria o conteúdo do card a partir do vazio e só mexe nele', () => {
    const a = counter.apply(counter.defaults(), { cardId: 'a', op: { type: 'inc' } }, ctx);
    const b = counter.apply(a, { cardId: 'b', op: { type: 'inc' } }, ctx);
    const a2 = counter.apply(b, { cardId: 'a', op: { type: 'inc' } }, ctx);
    expect(a2.cards).toEqual({ a: { value: 2 }, b: { value: 1 } });
  });

  it('operação que não muda nada devolve o mesmo documento (nada a gravar)', () => {
    const doc = counter.apply(counter.defaults(), { cardId: 'a', op: { type: 'inc' } }, ctx);
    expect(counter.apply(doc, { cardId: 'a', op: { type: 'noop' } }, ctx)).toBe(doc);
    expect(counter.apply(doc, { cardId: 'z', op: { type: 'noop' } }, ctx)).toBe(doc);
  });

  it('valida a operação com o id do card', () => {
    expect(counter.opSchema.safeParse({ cardId: 'a', op: { type: 'inc' } }).success).toBe(true);
    expect(counter.opSchema.safeParse({ op: { type: 'inc' } }).success).toBe(false);
    expect(counter.opSchema.safeParse({ cardId: 'a', op: { type: 'apagar-tudo' } }).success).toBe(
      false,
    );
  });

  it('remover card apaga só o conteúdo dele; descrição para a confirmação', () => {
    let doc = counter.apply(counter.defaults(), { cardId: 'a', op: { type: 'inc' } }, ctx);
    doc = counter.apply(doc, { cardId: 'b', op: { type: 'inc' } }, ctx);
    expect(counter.describeCard?.(doc, 'a', { cards: [] })).toBe('contador em 1');
    expect(counter.describeCard?.(doc, 'z', { cards: [] })).toBeNull();
    expect(counter.removeCard?.(doc, 'a', { cards: [] }).cards).toEqual({ b: { value: 1 } });
    expect(counter.removeCard?.(doc, 'z', { cards: [] })).toBe(doc);
  });
});

describe('definePerCardDomain com avisos', () => {
  /** Alarme por card: dispara em `at` e zera depois de disparar. */
  const alarm = definePerCardDomain({
    id: 'alarme',
    version: 1,
    content: z.object({ at: z.number().nullable() }),
    emptyContent: () => ({ at: null }),
    op: z.object({ at: z.number() }),
    apply: (_content, op) => ({ at: op.at }),
    describe: () => null,
    alerts: (content, card) =>
      content.at === null
        ? []
        : [
            {
              key: `${content.at}`,
              at: content.at,
              title: `Alarme ${card.id}`,
              body: '',
              sound: true,
            },
          ],
    fire: (content, key) => (key === `${content.at}` ? { at: null } : content),
  });
  const card = (id: string) => ({ id, widgetType: 'alarme' }) as CardInstance;
  const actx = (cards: CardInstance[]) => ({ cards, timeZone: 'UTC', now: 0 });

  it('avisos só dos cards que existem, com o id do card na chave', () => {
    let doc = alarm.apply(alarm.defaults(), { cardId: 'a', op: { at: 50 } }, ctx);
    doc = alarm.apply(doc, { cardId: 'sumiu', op: { at: 70 } }, ctx);
    expect(alarm.alerts!(doc, actx([card('a')]))).toEqual([
      { key: 'a|50', at: 50, title: 'Alarme a', body: '', sound: true, cardId: 'a' },
    ]);
  });

  it('disparar entrega a chave do próprio card ao conteúdo certo', () => {
    const doc = alarm.apply(alarm.defaults(), { cardId: 'a', op: { at: 50 } }, ctx);
    expect(alarm.fire!(doc, 'a|50', 60, actx([card('a')])).cards.a).toEqual({ at: null });
    expect(alarm.fire!(doc, 'a|49', 60, actx([card('a')]))).toBe(doc);
    expect(alarm.fire!(doc, 'b|50', 60, actx([card('a')]))).toBe(doc);
  });
});
