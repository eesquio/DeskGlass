import { z } from 'zod';
import type { DataContext } from '../data';

/**
 * Histórico da área de transferência (`data/clipboard.json`, do app todo). Os itens ficam do
 * mais recente para o mais antigo; os fixados não contam no limite e nunca saem sozinhos.
 */

export const CLIPBOARD_VERSION = 1;

export const MAX_ITEMS_RANGE = { min: 5, max: 500 } as const;
export const MAX_CHARS_RANGE = { min: 100, max: 100_000 } as const;

const settingsSchema = z.object({
  /** Captura pausada pelo usuário. */
  paused: z.boolean(),
  /** Itens não fixados guardados. */
  maxItems: z.number().int().min(MAX_ITEMS_RANGE.min).max(MAX_ITEMS_RANGE.max),
  /** Textos maiores que isto não são guardados. */
  maxItemChars: z.number().int().min(MAX_CHARS_RANGE.min).max(MAX_CHARS_RANGE.max),
});

const itemSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().max(MAX_CHARS_RANGE.max),
  at: z.number(),
  pinned: z.boolean(),
});

export const clipboardDocSchema = z.object({
  schemaVersion: z.number().int(),
  settings: settingsSchema,
  items: z.array(itemSchema),
});

export type ClipboardSettings = z.infer<typeof settingsSchema>;
export type ClipboardItem = z.infer<typeof itemSchema>;
export type ClipboardDoc = z.infer<typeof clipboardDocSchema>;

const idSchema = z.string().min(1).max(64);

export const clipboardOpSchema = z.discriminatedUnion('type', [
  // Teto só para não aceitar qualquer coisa pelo IPC; o limite do usuário vale no redutor.
  z.object({ type: z.literal('capture'), text: z.string().max(1_000_000) }),
  z.object({ type: z.literal('pin'), id: idSchema, pinned: z.boolean() }),
  z.object({ type: z.literal('remove'), id: idSchema }),
  z.object({ type: z.literal('clear') }),
  z.object({ type: z.literal('settings') }).extend(settingsSchema.partial().shape),
]);
export type ClipboardOp = z.infer<typeof clipboardOpSchema>;

export const DEFAULT_SETTINGS: ClipboardSettings = {
  paused: false,
  maxItems: 50,
  maxItemChars: 20_000,
};

export function emptyClipboard(): ClipboardDoc {
  return { schemaVersion: CLIPBOARD_VERSION, settings: { ...DEFAULT_SETTINGS }, items: [] };
}

/** Mantém todos os fixados e os `max` não fixados mais recentes. */
function trim(items: ClipboardItem[], max: number): ClipboardItem[] {
  let unpinned = 0;
  const kept = items.filter((item) => item.pinned || ++unpinned <= max);
  return kept.length === items.length ? items : kept;
}

/** Quantos itens não fixados sairiam com o limite `max` (para confirmar antes). */
export function overflowAt(doc: ClipboardDoc, max: number): number {
  return Math.max(0, doc.items.filter((item) => !item.pinned).length - max);
}

function capture(doc: ClipboardDoc, text: string, ctx: DataContext): ClipboardDoc {
  const { settings } = doc;
  if (settings.paused || text.trim() === '' || text.length > settings.maxItemChars) return doc;
  const existing = doc.items.find((item) => item.text === text);
  if (existing && doc.items[0] === existing) return doc;
  const item: ClipboardItem = existing
    ? { ...existing, at: ctx.now }
    : { id: ctx.newId(), text, at: ctx.now, pinned: false };
  const rest = doc.items.filter((i) => i !== existing);
  return { ...doc, items: trim([item, ...rest], settings.maxItems) };
}

export function applyClipboardOp(
  doc: ClipboardDoc,
  op: ClipboardOp,
  ctx: DataContext,
): ClipboardDoc {
  switch (op.type) {
    case 'capture':
      return capture(doc, op.text, ctx);
    case 'pin': {
      const target = doc.items.find((i) => i.id === op.id);
      if (!target || target.pinned === op.pinned) return doc;
      const items = doc.items.map((i) => (i === target ? { ...i, pinned: op.pinned } : i));
      // Desafixar pode passar do limite: sai o mais antigo, como numa captura.
      return { ...doc, items: trim(items, doc.settings.maxItems) };
    }
    case 'remove': {
      const items = doc.items.filter((i) => i.id !== op.id);
      return items.length === doc.items.length ? doc : { ...doc, items };
    }
    case 'clear': {
      const items = doc.items.filter((i) => i.pinned);
      return items.length === doc.items.length ? doc : { ...doc, items };
    }
    case 'settings': {
      const { type: _type, ...change } = op;
      const settings = { ...doc.settings, ...change };
      return { ...doc, settings, items: trim(doc.items, settings.maxItems) };
    }
  }
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Fixados primeiro (cada grupo do mais recente ao mais antigo), filtrados pela busca. */
export function searchItems(items: readonly ClipboardItem[], query: string): ClipboardItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = words.length
    ? items.filter((item) => {
        const text = fold(item.text);
        return words.every((w) => text.includes(w));
      })
    : [...items];
  return [...found.filter((i) => i.pinned), ...found.filter((i) => !i.pinned)];
}

const two = (n: number) => String(n).padStart(2, '0');

/** "agora", "há 5 min", "há 3 h", "ontem", "02/11", "02/11/2025" (hora local). */
export function ageLabel(at: number, now: number): string {
  const diff = Math.max(0, now - at);
  if (diff < 60_000) return 'agora';
  if (diff < 3_600_000) return `há ${Math.floor(diff / 60_000)} min`;
  const then = new Date(at);
  const today = new Date(now);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(then, today)) return `há ${Math.floor(diff / 3_600_000)} h`;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameDay(then, yesterday)) return 'ontem';
  const date = `${two(then.getDate())}/${two(then.getMonth() + 1)}`;
  return then.getFullYear() === today.getFullYear() ? date : `${date}/${then.getFullYear()}`;
}
