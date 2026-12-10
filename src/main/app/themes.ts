import { randomUUID } from 'node:crypto';
import { dialog } from 'electron';
import { findTheme } from '@shared/appearance';
import {
  addCustomTheme,
  applyThemeToAll,
  removeCustomTheme,
  renameCustomTheme,
} from '@shared/themes';
import type { InvokeHandlers } from '../ipc';
import type { AppState } from '../state/appState';

type ThemeHandlers = Pick<
  InvokeHandlers,
  'themes:save' | 'themes:rename' | 'themes:remove' | 'themes:apply-all'
>;

async function confirm(title: string, message: string, detail: string, ok: string) {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    title,
    message,
    detail,
    buttons: [ok, 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  });
  return response === 0;
}

/** Temas próprios: salvar, renomear, apagar (com confirmação) e aplicar a todos (com confirmação). */
export function createThemeHandlers(state: AppState): ThemeHandlers {
  return {
    'themes:save': (_e, name, style) => {
      const id = `tema-${randomUUID()}`;
      state.update((doc) => addCustomTheme(doc, { id, name, style }));
      return id;
    },
    'themes:rename': (_e, id, name) => state.update((doc) => renameCustomTheme(doc, id, name)),
    'themes:remove': async (_e, id) => {
      const theme = state.themes.find((t) => t.id === id);
      if (!theme) return false;
      const users = state.cards.filter((c) => c.appearance.themeId === id).length;
      const ok = await confirm(
        'Apagar tema',
        `Apagar o tema “${theme.name}”?`,
        users > 0
          ? `${users === 1 ? '1 card usa' : `${users} cards usam`} este tema e voltará${users === 1 ? '' : 'ão'} para o Vidro fosco, mantendo os próprios ajustes. Esta ação não pode ser desfeita.`
          : 'Esta ação não pode ser desfeita.',
        'Apagar',
      );
      if (!ok) return false;
      state.update((doc) => removeCustomTheme(doc, id));
      return true;
    },
    'themes:apply-all': async (_e, themeId) => {
      const theme = findTheme(themeId, state.themes);
      if (theme.id !== themeId) return false;
      const ok = await confirm(
        'Aplicar tema a todos',
        `Aplicar o tema “${theme.name}” a todos os cards?`,
        'Os ajustes de aparência feitos em cada card serão substituídos pelo tema. Os cards novos também usarão este tema.',
        'Aplicar a todos',
      );
      if (!ok) return false;
      state.update((doc) => applyThemeToAll(doc, themeId));
      return true;
    },
  };
}
