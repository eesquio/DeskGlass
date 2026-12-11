import { findShortcut, isAbsolutePath, normalizeUrl } from '@widgets/shortcuts/main';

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
}

export function createShortcutActions(deps: ShortcutDeps) {
  const icons = new Map<string, Promise<string | null>>();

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
        if (!isAbsolutePath(item.target) || !(await deps.exists(item.target))) {
          return { ok: false, reason: 'not-found' };
        }
        const error = await deps.openPath(item.target);
        return error ? { ok: false, reason: 'failed' } : { ok: true };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },

    async icon(path: string): Promise<string | null> {
      if (!isAbsolutePath(path) || !(await deps.exists(path))) return null;
      let icon = icons.get(path);
      if (!icon) {
        icon = deps.fileIcon(path).catch(() => null);
        icons.set(path, icon);
      }
      return icon;
    },

    exists(paths: readonly string[]): Promise<boolean[]> {
      return Promise.all(paths.map(async (p) => isAbsolutePath(p) && (await deps.exists(p))));
    },
  };
}
