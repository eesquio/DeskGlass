import { z } from 'zod';
import type { DataContext } from '../data';

/**
 * Atalhos rápidos de um card: pastas, arquivos, programas e sites. Quem abre é o processo
 * principal, sempre a partir do item gravado aqui (nunca de um caminho vindo da tela).
 */

export const MAX_SHORTCUTS = 60;
const MAX_TARGET = 2048;
const MAX_LABEL = 60;

/** Arquivos que só apontam para outra coisa: o card guarda uma cópia deles. */
const COPYABLE = ['.lnk', '.url', '.appref-ms'] as const;
/** Atalhos têm 1 a 4 KB; acima disto o card só aponta para o original. */
export const MAX_COPY_BYTES = 64 * 1024;

const copySchema = z.object({
  ext: z.enum(COPYABLE),
  data: z.base64().max(Math.ceil(MAX_COPY_BYTES / 3) * 4),
});
/** Conteúdo do arquivo de atalho, em base64: funciona mesmo se o original for apagado. */
export type ShortcutCopy = z.infer<typeof copySchema>;

/** Extensão do arquivo de atalho que merece cópia própria; null para o resto. */
export function copyableExtension(path: string): ShortcutCopy['ext'] | null {
  return COPYABLE.find((ext) => path.toLowerCase().endsWith(ext)) ?? null;
}

const itemSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(['path', 'url']),
  target: z.string().min(1).max(MAX_TARGET),
  /** Nome escolhido; vazio = nome padrão (nome do arquivo, da pasta ou do site). */
  label: z.string().max(MAX_LABEL),
  copy: copySchema.optional(),
});
export type Shortcut = z.infer<typeof itemSchema>;

export const shortcutsContentSchema = z.object({ items: z.array(itemSchema).max(MAX_SHORTCUTS) });
export type ShortcutsContent = z.infer<typeof shortcutsContentSchema>;

const idSchema = z.string().min(1).max(64);
export const shortcutsOpSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('add'),
    kind: z.enum(['path', 'url']),
    target: z.string().max(MAX_TARGET),
    label: z.string().max(MAX_LABEL).optional(),
    copy: copySchema.optional(),
  }),
  /** Guarda a cópia de um item que ainda não a tem. */
  z.object({ type: z.literal('attach'), id: idSchema, copy: copySchema }),
  z.object({ type: z.literal('rename'), id: idSchema, label: z.string().max(MAX_LABEL) }),
  z.object({ type: z.literal('remove'), id: idSchema }),
  z.object({ type: z.literal('move'), id: idSchema, to: z.number().int().min(0) }),
]);
export type ShortcutsOp = z.infer<typeof shortcutsOpSchema>;

export const emptyShortcuts = (): ShortcutsContent => ({ items: [] });

// Esquemas que nunca viram "https://…" (seriam aceitos como nome de site por engano).
const EXPLICIT_SCHEME =
  /^([a-z][a-z0-9+.-]*:\/\/|(javascript|data|vbscript|file|about|blob|mailto|ms-[a-z-]+):)/i;

/** Endereço de site válido (só http e https), com "https://" quando faltar; null se não for. */
export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(EXPLICIT_SCHEME.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  return url.href;
}

/** Caminho absoluto do Windows: "C:\…" ou de rede "\\servidor\…". */
export function isAbsolutePath(path: string): boolean {
  return /^[a-zA-Z]:\\/.test(path) || /^\\\\[^\\]+\\/.test(path);
}

const HIDDEN_EXTENSIONS = /\.(lnk|exe|url|appref-ms)$/i;

/** Nome mostrado: o escolhido ou o padrão (arquivo sem .exe/.lnk, pasta, unidade, site). */
export function displayLabel(item: Shortcut): string {
  if (item.label) return item.label;
  if (item.kind === 'url') {
    try {
      return new URL(item.target).hostname.replace(/^www\./, '');
    } catch {
      return item.target;
    }
  }
  const trimmed = item.target.replace(/\\+$/, '');
  if (/^[a-zA-Z]:$/.test(trimmed)) return `Unidade (${trimmed.toUpperCase()})`;
  const name = trimmed.split('\\').pop() ?? trimmed;
  return name.replace(HIDDEN_EXTENSIONS, '') || name;
}

const sameTarget = (a: Shortcut, kind: Shortcut['kind'], target: string) =>
  a.kind === kind &&
  (kind === 'path' ? a.target.toLowerCase() === target.toLowerCase() : a.target === target);

function cleanTarget(kind: Shortcut['kind'], target: string): string | null {
  if (kind === 'url') return normalizeUrl(target);
  const path = target.trim();
  return isAbsolutePath(path) ? path : null;
}

export type AddProblem = 'invalid' | 'duplicate' | 'full';

/** Por que o item não pode entrar na lista; null se pode. */
export function addProblem(
  { items }: ShortcutsContent,
  kind: Shortcut['kind'],
  rawTarget: string,
): AddProblem | null {
  const target = cleanTarget(kind, rawTarget);
  if (!target) return 'invalid';
  if (items.some((i) => sameTarget(i, kind, target))) return 'duplicate';
  return items.length >= MAX_SHORTCUTS ? 'full' : null;
}

export function applyShortcutsOp(
  content: ShortcutsContent,
  op: ShortcutsOp,
  ctx: DataContext,
): ShortcutsContent {
  const { items } = content;
  switch (op.type) {
    case 'add': {
      const target = cleanTarget(op.kind, op.target);
      if (!target || addProblem(content, op.kind, op.target)) return content;
      const label = (op.label ?? '').trim();
      const copy = op.kind === 'path' && op.copy ? { copy: op.copy } : {};
      return { items: [...items, { id: ctx.newId(), kind: op.kind, target, label, ...copy }] };
    }
    case 'attach':
      if (!items.some((i) => i.id === op.id && i.kind === 'path' && !i.copy)) return content;
      return { items: items.map((i) => (i.id === op.id ? { ...i, copy: op.copy } : i)) };
    case 'rename': {
      const label = op.label.trim();
      const target = items.find((i) => i.id === op.id);
      if (!target || target.label === label) return content;
      return { items: items.map((i) => (i === target ? { ...i, label } : i)) };
    }
    case 'remove': {
      const next = items.filter((i) => i.id !== op.id);
      return next.length === items.length ? content : { items: next };
    }
    case 'move': {
      const from = items.findIndex((i) => i.id === op.id);
      const to = Math.min(op.to, items.length - 1);
      if (from < 0 || from === to) return content;
      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      return { items: next };
    }
  }
}

export function describeShortcuts(content: ShortcutsContent): string | null {
  const n = content.items.length;
  if (n === 0) return null;
  return `${n} ${n === 1 ? 'atalho' : 'atalhos'}`;
}
