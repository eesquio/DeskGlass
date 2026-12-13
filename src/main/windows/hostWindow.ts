import { BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';
import { join } from 'node:path';

/** Prefixo do nome de quadro (`window.open(url, nome)`) que identifica um card. */
export const CARD_FRAME_PREFIX = 'card:';

/**
 * Opções de toda janela de card (aplicadas pelo setWindowOpenHandler do host). Só cards de
 * widgets com campos de texto (`needsKeyboard`) podem receber foco; mesmo assim continuam
 * fora do Alt+Tab (WS_EX_TOOLWINDOW) e atrás das outras janelas (hook de Z-order).
 */
export function cardWindowOptions(focusable: boolean): BrowserWindowConstructorOptions {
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
    focusable,
    roundedCorners: false,
    // Sem corretor ortográfico: ele baixaria dicionários da internet.
    webPreferences: { backgroundThrottling: false, spellcheck: false },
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
  needsKeyboard: (cardId: string) => boolean,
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
      spellcheck: false,
      // O sinal dos avisos toca no host, que nunca recebe clique.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });

  // Cada janela de card registra um ouvinte no host: mais de 10 não é vazamento.
  host.webContents.setMaxListeners(0);
  host.webContents.setWindowOpenHandler(({ frameName }) =>
    frameName.startsWith(CARD_FRAME_PREFIX)
      ? {
          action: 'allow',
          overrideBrowserWindowOptions: cardWindowOptions(
            needsKeyboard(frameName.slice(CARD_FRAME_PREFIX.length)),
          ),
        }
      : { action: 'deny' },
  );
  host.webContents.on('did-create-window', (win, details) => {
    const id = details.frameName.slice(CARD_FRAME_PREFIX.length);
    win.webContents.on('did-finish-load', () => {
      if (!host.isDestroyed()) host.webContents.send('card:loaded', id);
    });
    onCardWindow(id, win);
  });

  const target = rendererUrl('host', query);
  if (target.url) void host.loadURL(target.url);
  else void host.loadFile(target.file!, { search: query.replace(/^\?/, '') });
  return host;
}
