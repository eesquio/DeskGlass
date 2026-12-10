import type { BrowserWindow } from 'electron';
import * as win32 from './win32';

/**
 * Integração dos cards com a área de trabalho do Windows.
 *
 * 1. Estilo tool window: fora da barra de tarefas e do Alt+Tab.
 * 2. Dono = Progman (a janela da área de trabalho): janelas da área de trabalho
 *    continuam visíveis com Win+D e ficam sempre acima do papel de parede.
 * 3. WM_WINDOWPOSCHANGING: toda mudança de Z-order pedida para o card é trocada
 *    por HWND_BOTTOM, então clicar nele não o traz para a frente das outras janelas.
 *
 * Detalhes e testes manuais: docs/integracao-desktop.md.
 */

export function hwndOf(win: BrowserWindow): number {
  return Number(win.getNativeWindowHandle().readBigUInt64LE());
}

function desktopWindow(): number {
  return win32.findWindow('Progman');
}

/** Callback do hook de WM_WINDOWPOSCHANGING (executa de forma síncrona no WndProc). */
function keepAtBottom(lParam: Buffer): void {
  // Mudança causada por uma chamada nativa do próprio app (ex.: pushToBottom): não interferir.
  if (win32.isInNativeCall()) return;
  const address = lParam.readBigUInt64LE();
  if (address === 0n) return;
  const pos = win32.readMemory(address, win32.WINDOWPOS_SIZE);
  const flags = pos.readUInt32LE(win32.WINDOWPOS_FLAGS_OFFSET);
  if (flags & win32.SWP_NOZORDER) return;
  if (pos.readBigInt64LE(win32.WINDOWPOS_INSERT_AFTER_OFFSET) === BigInt(win32.HWND_BOTTOM)) return;
  const bottom = Buffer.alloc(8);
  bottom.writeBigInt64LE(BigInt(win32.HWND_BOTTOM));
  win32.writeMemory(address + BigInt(win32.WINDOWPOS_INSERT_AFTER_OFFSET), bottom);
}

/** Empurra o card para o fundo da pilha (logo acima da área de trabalho). */
export function pushToBottom(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  win32.setWindowPos(
    hwndOf(win),
    win32.HWND_BOTTOM,
    win32.SWP_NOMOVE | win32.SWP_NOSIZE | win32.SWP_NOACTIVATE,
  );
}

/** Aplica estilo, dono e hook. Pode ser chamada de novo (ex.: depois que o Explorer reinicia). */
export function attachToDesktop(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  const hwnd = hwndOf(win);

  const ex = win32.getExStyle(hwnd);
  const wanted = (ex | win32.WS_EX_TOOLWINDOW) & ~win32.WS_EX_APPWINDOW;
  if (wanted !== ex) win32.setExStyle(hwnd, wanted);

  const progman = desktopWindow();
  if (progman && win32.getOwner(hwnd) !== progman) win32.setOwner(hwnd, progman);

  if (!win.isWindowMessageHooked(win32.WM_WINDOWPOSCHANGING)) {
    win.hookWindowMessage(win32.WM_WINDOWPOSCHANGING, (_wParam, lParam) => keepAtBottom(lParam));
  }
  pushToBottom(win);
}

/** Estado atual de um card, para diagnóstico e testes manuais. */
export function describeAttachment(win: BrowserWindow): {
  hwnd: number;
  owner: number;
  progman: number;
  toolWindow: boolean;
} {
  const hwnd = hwndOf(win);
  return {
    hwnd,
    owner: win32.getOwner(hwnd),
    progman: desktopWindow(),
    toolWindow: (win32.getExStyle(hwnd) & win32.WS_EX_TOOLWINDOW) !== 0,
  };
}

let taskbarCreatedMessage = 0;

/**
 * Avisa quando o Explorer (re)cria a barra de tarefas — ou seja, reiniciou e
 * a janela Progman é nova. A mensagem é transmitida para janelas de nível superior,
 * então o hook fica numa janela que existe durante toda a vida do app.
 */
export function onTaskbarCreated(win: BrowserWindow, callback: () => void): void {
  taskbarCreatedMessage ||= win32.registerWindowMessage('TaskbarCreated');
  win.hookWindowMessage(taskbarCreatedMessage, () => callback());
}

const WM_TIMECHANGE = 0x001e;

/** Avisa quando o horário do sistema muda (ajuste manual, fuso, sincronização). */
export function onTimeChange(win: BrowserWindow, callback: () => void): void {
  win.hookWindowMessage(WM_TIMECHANGE, () => callback());
}
