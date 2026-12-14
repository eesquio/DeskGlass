import type { NewShortcut } from '@shared/ipc';
import type { PerCardDoc } from '@widgets/data';
import {
  addProblem,
  allShortcuts,
  copyableExtension,
  findShortcut,
  isAbsolutePath,
  normalizeUrl,
  type AddProblem,
  type ShortcutCopy,
  type ShortcutsContent,
} from '@widgets/shortcuts/main';

/**
 * Abrir atalhos e buscar ícones do Windows. O renderer só diz qual item abrir: o alvo vem dos
 * dados gravados e é validado de novo aqui (só caminhos absolutos e sites http/https).
 */

export type OpenResult = { ok: true } | { ok: false; reason: 'not-found' | 'failed' };

export interface ShortcutDeps {
  /** Documento atual do domínio `shortcuts`. */
  getDoc(): unknown;
  /** Assíncrono: um caminho de rede fora do ar não pode travar o processo principal. */
  exists(path: string): Promise<boolean>;
  /** shell.openPath: devolve '' em caso de sucesso ou a mensagem de erro. */
  openPath(path: string): Promise<string>;
  openExternal(url: string): Promise<void>;
  /** Ícone do Windows para o caminho, como data URL. */
  fileIcon(path: string): Promise<string | null>;
  /** Conteúdo (base64) do arquivo de atalho; null se não der para ler ou for grande demais. */
  readCopy(path: string): Promise<string | null>;
  /** Põe a cópia num arquivo que o Windows consiga abrir e devolve o caminho. */
  writeCopy(copy: ShortcutCopy): Promise<string>;
  /** Aplica uma operação aos atalhos de um card. */
  mutate(cardId: string, op: object): void;
}

export function createShortcutActions(deps: ShortcutDeps) {
  const icons = new Map<string, Promise<string | null>>();

  const copyOf = (path: string) =>
    allShortcuts(deps.getDoc()).find(({ item }) => item.target === path && item.copy)?.item.copy;

  async function makeCopy(path: string): Promise<ShortcutCopy | null> {
    const ext = copyableExtension(path);
    if (!ext || !isAbsolutePath(path)) return null;
    const data = await deps.readCopy(path).catch(() => null);
    return data ? { ext, data } : null;
  }

  return {
    async open(cardId: string, itemId: string): Promise<OpenResult> {
      const item = findShortcut(deps.getDoc(), cardId, itemId);
      if (!item) return { ok: false, reason: 'not-found' };
      try {
        if (item.kind === 'url') {
          // Revalida: o arquivo de dados pode ter sido editado à mão.
          if (normalizeUrl(item.target) !== item.target) return { ok: false, reason: 'failed' };
          await deps.openExternal(item.target);
          return { ok: true };
        }
        if (item.copy) {
          const error = await deps.openPath(await deps.writeCopy(item.copy));
          return error ? { ok: false, reason: 'failed' } : { ok: true };
        }
        if (!isAbsolutePath(item.target) || !(await deps.exists(item.target))) {
          return { ok: false, reason: 'not-found' };
        }
        const error = await deps.openPath(item.target);
        return error ? { ok: false, reason: 'failed' } : { ok: true };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },

    /** Acrescenta itens soltos ou escolhidos; devolve os motivos do que não entrou. */
    async add(cardId: string, targets: readonly NewShortcut[]): Promise<AddProblem[]> {
      const problems = new Set<AddProblem>();
      for (const { kind, target, label } of targets) {
        const copy = kind === 'path' ? await makeCopy(target) : null;
        const doc = deps.getDoc() as PerCardDoc<ShortcutsContent> | null;
        const problem = addProblem(doc?.cards[cardId] ?? { items: [] }, kind, target);
        if (problem) {
          problems.add(problem);
          continue;
        }
        deps.mutate(cardId, {
          type: 'add',
          kind,
          target,
          ...(label && { label }),
          ...(copy && { copy }),
        });
      }
      return [...problems];
    },

    /** Atalhos de antes das cópias próprias: guarda a cópia enquanto o original existe. */
    async adoptCopies(): Promise<void> {
      for (const { cardId, item } of allShortcuts(deps.getDoc())) {
        if (item.kind !== 'path' || item.copy || !copyableExtension(item.target)) continue;
        if (!(await deps.exists(item.target))) continue;
        const copy = await makeCopy(item.target);
        if (copy) deps.mutate(cardId, { type: 'attach', id: item.id, copy });
      }
    },

    async icon(path: string): Promise<string | null> {
      const copy = copyOf(path);
      if (!copy && (!isAbsolutePath(path) || !(await deps.exists(path)))) return null;
      let icon = icons.get(path);
      if (!icon) {
        const file = copy ? deps.writeCopy(copy) : Promise.resolve(path);
        icon = file.then((f) => deps.fileIcon(f)).catch(() => null);
        icons.set(path, icon);
      }
      return icon;
    },

    exists(paths: readonly string[]): Promise<boolean[]> {
      return Promise.all(
        paths.map(
          async (p) => copyOf(p) !== undefined || (isAbsolutePath(p) && (await deps.exists(p))),
        ),
      );
    },
  };
}
