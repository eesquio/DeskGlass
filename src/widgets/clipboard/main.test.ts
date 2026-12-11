import { describe, expect, it } from 'vitest';
import type { CardInstance } from '@shared/config';
import { applyClipboardOp, emptyClipboard } from './logic';
import { capturesClipboard, dataDomain } from './main';

const card = (id: string, widgetType: string) => ({ id, widgetType }) as CardInstance;
let seq = 0;
const ctx = { now: 1, newId: () => `i${++seq}` };
let doc = emptyClipboard();
doc = applyClipboardOp(doc, { type: 'capture', text: 'a' }, ctx);
doc = applyClipboardOp(doc, { type: 'capture', text: 'b' }, ctx);
doc = applyClipboardOp(doc, { type: 'pin', id: doc.items[0]!.id, pinned: true }, ctx);

describe('domínio do histórico da área de transferência', () => {
  it('não guarda cópias de segurança: "Limpar" e remover o card apagam de verdade', () => {
    expect(dataDomain.keepBackups).toBe(0);
  });

  it('remover o último card de histórico apaga tudo, inclusive os fixados, e avisa antes', () => {
    const cards = [card('h1', 'clipboard'), card('n1', 'notes')];
    expect(dataDomain.describeCard!(doc, 'h1', { cards })).toBe(
      'histórico da área de transferência (2 itens)',
    );
    const after = dataDomain.removeCard!(doc, 'h1', { cards });
    expect(after.items).toEqual([]);
    expect(after.settings).toEqual(doc.settings);
  });

  it('com outro card de histórico, ou removendo outro tipo de card, nada é apagado', () => {
    const cards = [card('h1', 'clipboard'), card('h2', 'clipboard'), card('n1', 'notes')];
    expect(dataDomain.describeCard!(doc, 'h1', { cards })).toBeNull();
    expect(dataDomain.removeCard!(doc, 'h1', { cards })).toBe(doc);
    expect(
      dataDomain.describeCard!(doc, 'n1', {
        cards: [card('n1', 'notes'), card('h1', 'clipboard')],
      }),
    ).toBeNull();
    expect(dataDomain.removeCard!(doc, 'n1', { cards: [card('n1', 'notes')] })).toBe(doc);
  });

  it('histórico vazio: nada a avisar; um item no singular', () => {
    const cards = [card('h1', 'clipboard')];
    expect(dataDomain.describeCard!(emptyClipboard(), 'h1', { cards })).toBeNull();
    const one = applyClipboardOp(emptyClipboard(), { type: 'capture', text: 'x' }, ctx);
    expect(dataDomain.describeCard!(one, 'h1', { cards })).toBe(
      'histórico da área de transferência (1 item)',
    );
  });

  it('captura só com um card de histórico existindo', () => {
    expect(capturesClipboard([card('n1', 'notes')])).toBe(false);
    expect(capturesClipboard([card('n1', 'notes'), card('h1', 'clipboard')])).toBe(true);
  });

  it('arquivo antigo sem versão vira histórico vazio com os ajustes padrão', () => {
    const migrated = dataDomain.migrations[0]!.migrate({});
    expect(dataDomain.schema.parse({ schemaVersion: 1, ...(migrated as object) })).toEqual(
      emptyClipboard(),
    );
  });
});
