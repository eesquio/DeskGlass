import { definePerCardDomain, type PerCardDoc } from '../data';
import {
  applyShortcutsOp,
  describeShortcuts,
  emptyShortcuts,
  shortcutsContentSchema,
  shortcutsOpSchema,
  type Shortcut,
  type ShortcutsContent,
} from './logic';

export { isAbsolutePath, normalizeUrl } from './logic';
export type { Shortcut } from './logic';

/** `data/shortcuts.json`: os atalhos de cada card; somem junto com o card (com aviso). */
export const dataDomain = definePerCardDomain({
  id: 'shortcuts',
  version: 1,
  content: shortcutsContentSchema,
  emptyContent: emptyShortcuts,
  op: shortcutsOpSchema,
  apply: applyShortcutsOp,
  describe: describeShortcuts,
});

export function findShortcut(doc: unknown, cardId: string, itemId: string): Shortcut | null {
  const cards = (doc as PerCardDoc<ShortcutsContent> | null)?.cards;
  return cards?.[cardId]?.items.find((i) => i.id === itemId) ?? null;
}
