import { clipboard, type BrowserWindow } from 'electron';
import { PRIVATE_CLIPBOARD_FORMATS, readClipboardSafely } from '@shared/clipboardPolicy';
import { hwndOf } from './desktopIntegration';
import * as win32 from './win32';

/** Programas costumam escrever na área de transferência em vários passos seguidos. */
const SETTLE_MS = 150;

function readMarks(hwnd: number) {
  const f = PRIVATE_CLIPBOARD_FORMATS;
  let canIncludeInHistory: number | null = null;
  if (win32.hasClipboardFormat(f.canIncludeInHistory)) {
    // Formato presente mas ilegível (área ocupada): trata como "não incluir" — melhor perder um
    // item do que guardar uma senha.
    canIncludeInHistory = win32.readClipboardDword(hwnd, f.canIncludeInHistory) ?? 0;
  }
  return {
    excludeFromMonitor: win32.hasClipboardFormat(f.excludeFromMonitor),
    viewerIgnore: win32.hasClipboardFormat(f.viewerIgnore),
    canIncludeInHistory,
  };
}

/**
 * Avisa a cada texto copiado no Windows, exceto o que vier marcado como privado (gerenciadores
 * de senha). Usa a janela host (existe a vida toda do app) para receber WM_CLIPBOARDUPDATE.
 * Devolve a função que para de observar.
 */
export function watchClipboard(
  host: BrowserWindow,
  onText: (text: string) => void,
  onError: (error: unknown) => void,
): () => void {
  const hwnd = hwndOf(host);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const read = async () => {
    timer = null;
    try {
      const text = await readClipboardSafely({
        sequence: win32.clipboardSequence,
        marks: () => readMarks(hwnd),
        readText: () => clipboard.readText(),
      });
      // Parou durante a leitura (último card de histórico removido): não guarda mais nada.
      if (text && !stopped) onText(text);
    } catch (error) {
      onError(error);
    }
  };

  host.hookWindowMessage(win32.WM_CLIPBOARDUPDATE, () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void read(), SETTLE_MS);
  });
  if (!win32.addClipboardListener(hwnd)) {
    onError(new Error('AddClipboardFormatListener falhou'));
  }

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    host.unhookWindowMessage(win32.WM_CLIPBOARDUPDATE);
    if (!host.isDestroyed()) win32.removeClipboardListener(hwnd);
  };
}
