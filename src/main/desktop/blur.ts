import type { BrowserWindow } from 'electron';
import type { BlurMode } from '@shared/appearance';
import { hwndOf } from './desktopIntegration';
import * as win32 from './win32';

/**
 * Desfoque nativo atrás do card (ver docs/integracao-desktop.md, "Desfoque").
 * O CSS não consegue desfocar o que está atrás da janela; o DWM consegue.
 */

// Alfa mínimo: a cor do card vem do CSS por cima; o acrílico exige alfa diferente de zero.
const NEUTRAL_TINT = 0x01000000;

const CORNERS: Record<number, number> = {
  0: win32.DWMWCP_DONOTROUND,
  4: win32.DWMWCP_ROUNDSMALL,
  8: win32.DWMWCP_ROUND,
};

/** Último estado aplicado por janela, para não repetir chamadas nativas sem mudança. */
const applied = new WeakMap<BrowserWindow, string>();

/**
 * Liga o desfoque e arredonda os cantos pelo próprio DWM. `radius` deve ser o raio efetivo
 * (0, 4 ou 8; ver `effectiveRadius`): o DWM ignora a região da janela ao desenhar o
 * desfoque, então só o arredondamento dele recorta o fundo. O DWM acompanha sozinho mudanças
 * de tamanho e de escala. Com `nenhum`, desfaz tudo. Só age quando algo mudou.
 */
export function applyBlur(win: BrowserWindow, mode: BlurMode, radius: number): void {
  if (win.isDestroyed()) return;
  // Chamadas koffi aninhadas corrompem a memória (ver win32.ts): se vier de dentro de uma
  // chamada nativa (ex.: evento disparado por ela), adia para depois.
  if (win32.isInNativeCall()) {
    setImmediate(() => applyBlur(win, mode, radius));
    return;
  }
  const key = mode === 'nenhum' ? 'nenhum' : `${mode}:${radius}`;
  const previous = applied.get(win);
  if (previous === key) return;
  applied.set(win, key);

  const hwnd = hwndOf(win);
  if (mode === 'nenhum') {
    if (previous === undefined) return; // nunca teve desfoque
    win32.setAccent(hwnd, win32.ACCENT_DISABLED, 0);
    win32.setDwmInt(hwnd, win32.DWMWA_WINDOW_CORNER_PREFERENCE, win32.DWMWCP_DONOTROUND);
    return;
  }
  if (!previous?.startsWith(`${mode}:`)) {
    const state =
      mode === 'acrilico' ? win32.ACCENT_ENABLE_ACRYLICBLURBEHIND : win32.ACCENT_ENABLE_BLURBEHIND;
    win32.setAccent(hwnd, state, NEUTRAL_TINT);
    win32.setDwmInt(hwnd, win32.DWMWA_BORDER_COLOR, win32.DWMWA_COLOR_NONE | 0);
  }
  win32.setDwmInt(
    hwnd,
    win32.DWMWA_WINDOW_CORNER_PREFERENCE,
    CORNERS[radius] ?? win32.DWMWCP_ROUND,
  );
}
