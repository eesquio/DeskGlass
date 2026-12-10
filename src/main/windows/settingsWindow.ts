import { BrowserWindow } from 'electron';
import { join } from 'node:path';
import { rendererUrl } from './hostWindow';

let settings: BrowserWindow | null = null;

export function getSettingsWindow(): BrowserWindow | null {
  return settings && !settings.isDestroyed() ? settings : null;
}

/** Abre (ou traz para frente) a janela de configurações. */
export function openSettingsWindow(icon: string, onReady?: (win: BrowserWindow) => void): void {
  const existing = getSettingsWindow();
  if (existing) {
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    onReady?.(existing);
    return;
  }
  const win = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 820,
    minHeight: 560,
    show: false,
    title: 'DeskGlass — Configurações',
    icon,
    backgroundColor: '#14161c',
    autoHideMenuBar: true,
    // Sem corretor ortográfico: ele baixaria dicionários da internet.
    webPreferences: { preload: join(__dirname, '../preload/index.js'), spellcheck: false },
  });
  settings = win;
  win.removeMenu();
  win.once('ready-to-show', () => {
    win.show();
    onReady?.(win);
  });
  win.on('closed', () => {
    settings = null;
  });
  const target = rendererUrl('settings');
  if (target.url) void win.loadURL(target.url);
  else void win.loadFile(target.file!);
}
