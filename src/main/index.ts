import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';

function createSettingsWindow(): void {
  const win = new BrowserWindow({
    width: 960,
    height: 680,
    title: 'DeskGlass — Configurações',
    webPreferences: { preload: join(__dirname, '../preload/index.js') },
  });
  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/settings.html`);
  } else {
    void win.loadFile(join(__dirname, '../renderer/settings.html'));
  }
}

void app.whenReady().then(createSettingsWindow);
app.on('window-all-closed', () => app.quit());
