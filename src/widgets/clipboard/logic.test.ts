import { describe, expect, it } from 'vitest';
import {
  ageLabel,
  applyClipboardOp,
  emptyClipboard,
  overflowAt,
  searchItems,
  type ClipboardDoc,
  type ClipboardOp,
} from './logic';

let seq = 0;
const ctx = (now = 1_000) => ({ now, newId: () => `id${++seq}` });

function run(ops: ClipboardOp[], doc: ClipboardDoc = emptyClipboard()): ClipboardDoc {
  return ops.reduce((d, op, i) => applyClipboardOp(d, op, ctx(1_000 + i)), doc);
}
const texts = (doc: ClipboardDoc) => doc.items.map((i) => i.text);
const capture = (text: string): ClipboardOp => ({ type: 'capture', text });

describe('capturar', () => {
  it('o mais novo fica no topo', () => {
    expect(texts(run([capture('a'), capture('b')]))).toEqual(['b', 'a']);
  });

  it('texto repetido sobe para o topo sem duplicar; repetir o do topo não muda nada', () => {
    const doc = run([capture('a'), capture('b'), capture('a')]);
    expect(texts(doc)).toEqual(['a', 'b']);
    expect(applyClipboardOp(doc, capture('a'), ctx(9_999))).toBe(doc);
  });

  it('vazio, só espaços e acima do limite de tamanho são ignorados (nunca cortados)', () => {
    const doc = run([{ type: 'settings', maxItemChars: 100 }]);
    expect(applyClipboardOp(doc, capture(''), ctx())).toBe(doc);
    expect(applyClipboardOp(doc, capture('  \n\t'), ctx())).toBe(doc);
    expect(applyClipboardOp(doc, capture('x'.repeat(101)), ctx())).toBe(doc);
    expect(texts(applyClipboardOp(doc, capture('x'.repeat(100)), ctx()))).toHaveLength(1);
  });

  it('pausado não captura', () => {
    const doc = run([{ type: 'settings', paused: true }]);
    expect(applyClipboardOp(doc, capture('segredo'), ctx())).toBe(doc);
  });

  it('acima do limite sai o mais antigo não fixado; fixados não contam nem saem', () => {
    let doc = run([{ type: 'settings', maxItems: 5 }, capture('fixo')]);
    doc = applyClipboardOp(doc, { type: 'pin', id: doc.items[0]!.id, pinned: true }, ctx());
    doc = run(['1', '2', '3', '4', '5', '6'].map(capture), doc);
    expect(texts(doc)).toEqual(['6', '5', '4', '3', '2', 'fixo']);
  });
});

describe('fixar, excluir, limpar e ajustes', () => {
  it('excluir um item; limpar tira só os não fixados', () => {
    let doc = run([capture('a'), capture('b'), capture('c')]);
    const [c, b] = doc.items;
    doc = applyClipboardOp(doc, { type: 'pin', id: b!.id, pinned: true }, ctx());
    doc = applyClipboardOp(doc, { type: 'remove', id: c!.id }, ctx());
    expect(texts(doc)).toEqual(['b', 'a']);
    doc = applyClipboardOp(doc, { type: 'clear' }, ctx());
    expect(texts(doc)).toEqual(['b']);
  });

  it('reduzir o limite informa antes quantos sairiam e depois remove', () => {
    const doc = run(['1', '2', '3', '4', '5', '6', '7'].map(capture));
    expect(overflowAt(doc, 5)).toBe(2);
    expect(overflowAt(doc, 50)).toBe(0);
    expect(texts(applyClipboardOp(doc, { type: 'settings', maxItems: 5 }, ctx()))).toEqual([
      '7',
      '6',
      '5',
      '4',
      '3',
    ]);
  });

  it('reduzir o limite de tamanho não apaga os itens já guardados', () => {
    const doc = run([capture('x'.repeat(500))]);
    const next = applyClipboardOp(doc, { type: 'settings', maxItemChars: 100 }, ctx());
    expect(next.items).toHaveLength(1);
  });

  it('id inexistente não muda nada', () => {
    const doc = run([capture('a')]);
    expect(applyClipboardOp(doc, { type: 'remove', id: 'zzz' }, ctx())).toBe(doc);
    expect(applyClipboardOp(doc, { type: 'pin', id: 'zzz', pinned: true }, ctx())).toBe(doc);
  });
});

describe('busca e exibição', () => {
  it('fixados primeiro; busca sem diferenciar maiúsculas e acentos, todas as palavras', () => {
    let doc = run([capture('Reunião às 15h'), capture('endereço da casa'), capture('CPF')]);
    doc = applyClipboardOp(doc, { type: 'pin', id: doc.items[2]!.id, pinned: true }, ctx());
    expect(searchItems(doc.items, '').map((i) => i.text)).toEqual([
      'Reunião às 15h',
      'CPF',
      'endereço da casa',
    ]);
    expect(searchItems(doc.items, 'REUNIAO 15').map((i) => i.text)).toEqual(['Reunião às 15h']);
    expect(searchItems(doc.items, 'endereco casa').map((i) => i.text)).toEqual([
      'endereço da casa',
    ]);
    expect(searchItems(doc.items, 'nada')).toEqual([]);
  });

  it('idade do item', () => {
    const min = 60_000;
    const now = new Date(2026, 11, 10, 15, 0).getTime();
    expect(ageLabel(now - 20_000, now)).toBe('agora');
    expect(ageLabel(now - 5 * min, now)).toBe('há 5 min');
    expect(ageLabel(now - 3 * 60 * min, now)).toBe('há 3 h');
    expect(ageLabel(new Date(2026, 11, 9, 23, 0).getTime(), now)).toBe('ontem');
    expect(ageLabel(new Date(2026, 10, 2, 9, 0).getTime(), now)).toBe('02/11');
  });
});
