import { BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';
import { join } from 'node:path';

/** Prefixo do nome de quadro (`window.open(url, nome)`) que identifica um card. */
export const CARD_FRAME_PREFIX = 'card:';

/** Opções de toda janela de card (aplicadas pelo setWindowOpenHandler do host). */
export function cardWindowOptions(): BrowserWindowConstructorOptions {
  return {
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    thickFrame: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    roundedCorners: false,
    webPreferences: { backgroundThrottling: false },
  };
}

export function rendererUrl(
  page: 'host' | 'settings',
  query = '',
): { url?: string; file?: string } {
  const devServer = process.env['ELECTRON_RENDERER_URL'];
  if (devServer) return { url: `${devServer}/${page}.html${query}` };
  return { file: join(__dirname, `../renderer/${page}.html`) };
}

/**
 * Janela oculta que desenha todos os cards. Cada card é uma janela filha aberta
 * pelo host com `window.open`, no mesmo processo de renderização (economia de RAM).
 */
export function createHostWindow(
  onCardWindow: (cardId: string, win: BrowserWindow) => void,
  query = '',
): BrowserWindow {
  const host = new BrowserWindow({
    show: false,
    width: 200,
    height: 200,
    skipTaskbar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      backgroundThrottling: false,
    },
  });

  host.webContents.setWindowOpenHandler(({ frameName }) =>
    frameName.startsWith(CARD_FRAME_PREFIX)
      ? { action: 'allow', overrideBrowserWindowOptions: cardWindowOptions() }
      : { action: 'deny' },
  );
  host.webContents.on('did-create-window', (win, details) => {
    onCardWindow(details.frameName.slice(CARD_FRAME_PREFIX.length), win);
  });

  const target = rendererUrl('host', query);
  if (target.url) void host.loadURL(target.url);
  else void host.loadFile(target.file!, { search: query.replace(/^\?/, '') });
  return host;
}
