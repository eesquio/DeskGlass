import { screen, type BrowserWindow } from 'electron';
import { hwndOf } from './desktopIntegration';
import * as win32 from './win32';

/** Desfoque do que está atrás do card (ver docs/integracao-desktop.md, "Desfoque"). */
export type BlurMode = 'nenhum' | 'vidro' | 'acrilico';

// Alfa mínimo: a cor do card vem do CSS por cima; o acrílico exige alfa diferente de zero.
const NEUTRAL_TINT = 0x01000000;

/**
 * Liga o desfoque nativo e recorta a janela no raio do card (sem o recorte o DWM desfoca o
 * retângulo inteiro e desenha uma borda própria). Com `nenhum`, desfaz as duas coisas.
 * Chame de novo quando o tamanho, o raio ou o monitor (escala) do card mudarem.
 */
export function applyBlur(win: BrowserWindow, mode: BlurMode, radius: number): void {
  if (win.isDestroyed()) return;
  const hwnd = hwndOf(win);
  if (mode === 'nenhum') {
    win32.setAccent(hwnd, win32.ACCENT_DISABLED, 0);
    win32.clearRegion(hwnd);
    return;
  }
  const state =
    mode === 'acrilico' ? win32.ACCENT_ENABLE_ACRYLICBLURBEHIND : win32.ACCENT_ENABLE_BLURBEHIND;
  win32.setAccent(hwnd, state, NEUTRAL_TINT);
  win32.setDwmInt(hwnd, win32.DWMWA_WINDOW_CORNER_PREFERENCE, win32.DWMWCP_DONOTROUND);
  win32.setDwmInt(hwnd, win32.DWMWA_BORDER_COLOR, win32.DWMWA_COLOR_NONE | 0);
  const bounds = win.getBounds();
  const scale = screen.getDisplayMatching(bounds).scaleFactor;
  win32.setRoundRegion(
    hwnd,
    Math.round(bounds.width * scale),
    Math.round(bounds.height * scale),
    radius * scale,
  );
}
