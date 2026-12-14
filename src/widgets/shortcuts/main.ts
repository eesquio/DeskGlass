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

export {
  MAX_COPY_BYTES,
  addProblem,
  copyableExtension,
  isAbsolutePath,
  normalizeUrl,
} from './logic';
export type { AddProblem, Shortcut, ShortcutCopy, ShortcutsContent } from './logic';

/** `data/shortcuts.json`: os atalhos de cada card; somem junto com o card (com aviso). */
export const dataDomain = definePerCardDomain({
  id: 'shortcuts',
  // v2 (0.7.0): itens podem trazer uma cópia do arquivo de atalho.
  version: 2,
  content: shortcutsContentSchema,
  emptyContent: emptyShortcuts,
  op: shortcutsOpSchema,
  apply: applyShortcutsOp,
  describe: describeShortcuts,
  migrations: [{ from: 1, migrate: (doc) => doc }],
});

/** Todos os itens de todos os cards. */
export function allShortcuts(doc: unknown): { cardId: string; item: Shortcut }[] {
  const cards = (doc as PerCardDoc<ShortcutsContent> | null)?.cards ?? {};
  return Object.entries(cards).flatMap(([cardId, c]) => c.items.map((item) => ({ cardId, item })));
}

export function findShortcut(doc: unknown, cardId: string, itemId: string): Shortcut | null {
  const cards = (doc as PerCardDoc<ShortcutsContent> | null)?.cards;
  return cards?.[cardId]?.items.find((i) => i.id === itemId) ?? null;
}
