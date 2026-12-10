import { describe, expect, it } from 'vitest';
import {
  MAX_NOTES,
  applyNotesOp,
  describeNotes,
  emptyNotes,
  noteTitle,
  notesOpSchema,
  notesView,
  type NotesContent,
} from './logic';

const ctx = { now: 1000, newId: () => 'gerado' };
const note = (id: string, text: string) => ({ id, text, updatedAt: 0 });
const content = (ids: string[], activeId: string | null = ids[0] ?? null): NotesContent => ({
  notes: ids.map((id) => note(id, `texto ${id}`)),
  activeId,
});

describe('applyNotesOp', () => {
  it('a primeira digitação num card vazio cria a nota e a ativa', () => {
    const next = applyNotesOp(emptyNotes(), { type: 'edit', id: 'n1', text: 'Olá' }, ctx);
    expect(next).toEqual({ notes: [{ id: 'n1', text: 'Olá', updatedAt: 1000 }], activeId: 'n1' });
  });

  it('editar troca o texto e a hora; texto igual não muda nada', () => {
    const start = content(['a', 'b'], 'b');
    const next = applyNotesOp(start, { type: 'edit', id: 'a', text: 'novo' }, ctx);
    expect(next.notes[0]).toEqual({ id: 'a', text: 'novo', updatedAt: 1000 });
    expect(next.activeId).toBe('b');
    expect(applyNotesOp(next, { type: 'edit', id: 'a', text: 'novo' }, ctx)).toBe(next);
  });

  it('nova nota entra no fim e fica ativa; no limite, nada muda', () => {
    const next = applyNotesOp(content(['a']), { type: 'add', id: 'b' }, ctx);
    expect(next.notes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(next.activeId).toBe('b');
    const full = content(Array.from({ length: MAX_NOTES }, (_, i) => `n${i}`));
    expect(applyNotesOp(full, { type: 'add', id: 'x' }, ctx)).toBe(full);
  });

  it('apagar a nota ativa ativa a vizinha seguinte (ou a anterior, se era a última)', () => {
    const start = content(['a', 'b', 'c'], 'b');
    const mid = applyNotesOp(start, { type: 'remove', id: 'b' }, ctx);
    expect(mid).toEqual({ notes: [note('a', 'texto a'), note('c', 'texto c')], activeId: 'c' });
    const last = applyNotesOp(mid, { type: 'remove', id: 'c' }, ctx);
    expect(last.activeId).toBe('a');
  });

  it('apagar a única nota deixa o card vazio; id desconhecido não muda nada', () => {
    const one = content(['a']);
    expect(applyNotesOp(one, { type: 'remove', id: 'a' }, ctx)).toEqual(emptyNotes());
    expect(applyNotesOp(one, { type: 'remove', id: 'z' }, ctx)).toBe(one);
  });

  it('apagar outra nota mantém a ativa; ativar troca só se existir', () => {
    const start = content(['a', 'b'], 'a');
    expect(applyNotesOp(start, { type: 'remove', id: 'b' }, ctx).activeId).toBe('a');
    expect(applyNotesOp(start, { type: 'activate', id: 'b' }, ctx).activeId).toBe('b');
    expect(applyNotesOp(start, { type: 'activate', id: 'z' }, ctx)).toBe(start);
    expect(applyNotesOp(start, { type: 'activate', id: 'a' }, ctx)).toBe(start);
  });
});

describe('notesOpSchema', () => {
  it('recusa texto acima do limite e operações desconhecidas', () => {
    expect(notesOpSchema.safeParse({ type: 'edit', id: 'a', text: 'x' }).success).toBe(true);
    expect(
      notesOpSchema.safeParse({ type: 'edit', id: 'a', text: 'x'.repeat(100_001) }).success,
    ).toBe(false);
    expect(notesOpSchema.safeParse({ type: 'clear' }).success).toBe(false);
  });
});

describe('describeNotes / noteTitle / notesView', () => {
  it('conta só as notas com texto', () => {
    expect(describeNotes({ notes: [note('a', 'x'), note('b', '  ')], activeId: 'a' })).toBe(
      '1 nota',
    );
    expect(describeNotes(content(['a', 'b']))).toBe('2 notas');
    expect(describeNotes({ notes: [note('a', '')], activeId: 'a' })).toBeNull();
  });

  it('título = primeira linha com texto, encurtada', () => {
    expect(noteTitle('\n  Compras da semana  \nleite')).toBe('Compras da semana');
    expect(noteTitle('x'.repeat(50))).toBe(`${'x'.repeat(39)}…`);
    expect(noteTitle('   \n')).toBe('Nota vazia');
  });

  it('card sem notas mostra uma nota vazia; ativa desconhecida → a primeira', () => {
    const view = notesView(undefined, 'provisoria');
    expect(view.notes).toEqual([{ id: 'provisoria', text: '', updatedAt: 0 }]);
    expect(view.active.id).toBe('provisoria');
    expect(notesView(content(['a', 'b'], 'zz'), 'p').active.id).toBe('a');
    expect(notesView(content(['a', 'b'], 'b'), 'p').active.id).toBe('b');
  });
});
