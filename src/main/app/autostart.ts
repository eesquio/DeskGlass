import { app } from 'electron';

export const AUTOSTART_ARG = '--autostart';

/**
 * Liga/desliga o início com o Windows (chave Run do usuário, sem administrador).
 * Em desenvolvimento não faz nada, para não registrar o executável do Electron; numa pasta de dados
 * avulsa (testes) também não, para não mexer na escolha feita na instalação de verdade.
 */
export function applyAutostart(enabled: boolean): void {
  if (!app.isPackaged || app.commandLine.hasSwitch('user-data-dir')) return;
  app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: [AUTOSTART_ARG] });
}

export const launchedAtLogin = (): boolean => process.argv.includes(AUTOSTART_ARG);
