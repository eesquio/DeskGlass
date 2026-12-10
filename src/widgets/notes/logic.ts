import { z } from 'zod';
import type { DataContext } from '../data';

/** Notas por card. Limites generosos, só para um arquivo corrompido não travar o app. */
export const MAX_NOTES = 50;
export const MAX_NOTE_LENGTH = 100_000;

const noteId = z.string().min(1).max(64);

export const noteSchema = z.object({
  id: noteId,
  text: z.string().max(MAX_NOTE_LENGTH),
  updatedAt: z.number(),
});
export type Note = z.infer<typeof noteSchema>;

export const notesContentSchema = z.object({
  notes: z.array(noteSchema).max(MAX_NOTES),
  activeId: noteId.nullable(),
});
export type NotesContent = z.infer<typeof notesContentSchema>;

export const notesOpSchema = z.discriminatedUnion('type', [
  /** Cria a nota se ainda não existir (a primeira digitação num card vazio). */
  z.object({ type: z.literal('edit'), id: noteId, text: z.string().max(MAX_NOTE_LENGTH) }),
  z.object({ type: z.literal('add'), id: noteId }),
  z.object({ type: z.literal('remove'), id: noteId }),
  z.object({ type: z.literal('activate'), id: noteId }),
]);
export type NotesOp = z.infer<typeof notesOpSchema>;

export function emptyNotes(): NotesContent {
  return { notes: [], activeId: null };
}

export function applyNotesOp(content: NotesContent, op: NotesOp, ctx: DataContext): NotesContent {
  const index = content.notes.findIndex((n) => n.id === op.id);
  switch (op.type) {
    case 'edit': {
      const current = content.notes[index];
      if (!current) {
        if (content.notes.length >= MAX_NOTES) return content;
        const created = { id: op.id, text: op.text, updatedAt: ctx.now };
        return { notes: [...content.notes, created], activeId: op.id };
      }
      if (current.text === op.text) return content;
      const notes = content.notes.slice();
      notes[index] = { ...current, text: op.text, updatedAt: ctx.now };
      return { ...content, notes };
    }
    case 'add': {
      if (index >= 0) return applyNotesOp(content, { type: 'activate', id: op.id }, ctx);
      if (content.notes.length >= MAX_NOTES) return content;
      const created = { id: op.id, text: '', updatedAt: ctx.now };
      return { notes: [...content.notes, created], activeId: op.id };
    }
    case 'remove': {
      if (index < 0) return content;
      const notes = content.notes.filter((n) => n.id !== op.id);
      if (content.activeId !== op.id) return { ...content, notes };
      // A seguinte ocupa o lugar da apagada; se era a última, a anterior.
      const neighbor = notes[index] ?? notes[index - 1] ?? null;
      return { notes, activeId: neighbor?.id ?? null };
    }
    case 'activate':
      if (index < 0 || content.activeId === op.id) return content;
      return { ...content, activeId: op.id };
  }
}

/** Para a confirmação ao remover o card. */
export function describeNotes(content: NotesContent): string | null {
  const count = content.notes.filter((n) => n.text.trim() !== '').length;
  if (count === 0) return null;
  return count === 1 ? '1 nota' : `${count} notas`;
}

const TITLE_LENGTH = 40;

export function noteTitle(text: string): string {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l !== '');
  if (!line) return 'Nota vazia';
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH - 1)}…` : line;
}

/**
 * O que o card mostra: as notas e a ativa. Sem notas, uma nota vazia provisória
 * (`fallbackId`), criada de verdade na primeira digitação.
 */
export function notesView(
  content: NotesContent | undefined,
  fallbackId: string,
): { notes: Note[]; active: Note } {
  const notes = content?.notes.length
    ? content.notes
    : [{ id: fallbackId, text: '', updatedAt: 0 }];
  const active = notes.find((n) => n.id === content?.activeId) ?? notes[0]!;
  return { notes, active };
}
