import { app } from 'electron';

export const AUTOSTART_ARG = '--autostart';

/**
 * Liga/desliga o início com o Windows (chave Run do usuário, sem administrador).
 * Em desenvolvimento não faz nada, para não registrar o executável do Electron.
 */
export function applyAutostart(enabled: boolean): void {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: [AUTOSTART_ARG] });
}

export const launchedAtLogin = (): boolean => process.argv.includes(AUTOSTART_ARG);
