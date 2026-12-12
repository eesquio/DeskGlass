import type { CardInstance } from '@shared/config';
import type { DataDomain, RemovalContext } from '../data';
import {
  CLIPBOARD_VERSION,
  DEFAULT_SETTINGS,
  applyClipboardOp,
  clipboardDocSchema,
  clipboardOpSchema,
  emptyClipboard,
  type ClipboardDoc,
  type ClipboardOp,
} from './logic';

export const CLIPBOARD_WIDGET = 'clipboard';

/** A captura só roda enquanto existir um card de histórico (oculto também conta). */
export function capturesClipboard(cards: readonly CardInstance[]): boolean {
  return cards.some((c) => c.widgetType === CLIPBOARD_WIDGET);
}

/** O card removido é o último de histórico: o histórico vai junto (pode guardar senhas). */
function isLastHistoryCard(cardId: string, ctx: RemovalContext): boolean {
  const removed = ctx.cards.find((c) => c.id === cardId);
  if (removed?.widgetType !== CLIPBOARD_WIDGET) return false;
  return !ctx.cards.some((c) => c.id !== cardId && c.widgetType === CLIPBOARD_WIDGET);
}

/**
 * `data/clipboard.json`: um histórico só, do app todo. Remover o último card de histórico apaga
 * o histórico inteiro (o diálogo de remoção diz quantos itens); os ajustes ficam. Sem cópias de
 * segurança: o que for limpo não pode sobrar em `backups/`.
 */
export const dataDomain: DataDomain<ClipboardDoc, ClipboardOp> = {
  id: 'clipboard',
  version: CLIPBOARD_VERSION,
  schema: clipboardDocSchema,
  opSchema: clipboardOpSchema,
  defaults: emptyClipboard,
  keepBackups: 0,
  migrations: [{ from: 0, migrate: () => ({ settings: { ...DEFAULT_SETTINGS }, items: [] }) }],
  apply: applyClipboardOp,
  describeCard(doc, cardId, ctx) {
    if (doc.items.length === 0 || !isLastHistoryCard(cardId, ctx)) return null;
    const n = doc.items.length;
    return `histórico da área de transferência (${n} ${n === 1 ? 'item' : 'itens'})`;
  },
  removeCard(doc, cardId, ctx) {
    if (doc.items.length === 0 || !isLastHistoryCard(cardId, ctx)) return doc;
    return { ...doc, items: [] };
  },
};
