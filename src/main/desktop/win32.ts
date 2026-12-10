import koffi from 'koffi';

/**
 * Chamadas Win32 usadas para integrar os cards à área de trabalho.
 * Todo acesso nativo do app à API de janelas passa por aqui (ver docs/integracao-desktop.md).
 * HWNDs cabem em 32 bits mesmo no Windows 64 bits, então trafegam como `number`.
 */

export const GWL_EXSTYLE = -20;
export const GWLP_HWNDPARENT = -8;
export const WS_EX_TOOLWINDOW = 0x00000080;
export const WS_EX_APPWINDOW = 0x00040000;
export const WS_EX_NOACTIVATE = 0x08000000;
export const HWND_BOTTOM = 1;
export const SWP_NOSIZE = 0x0001;
export const SWP_NOMOVE = 0x0002;
export const SWP_NOZORDER = 0x0004;
export const SWP_NOACTIVATE = 0x0010;
export const SWP_FRAMECHANGED = 0x0020;
export const SWP_NOOWNERZORDER = 0x0200;
export const WM_WINDOWPOSCHANGING = 0x0046;

/** Layout de WINDOWPOS no x64: hwnd(8) hwndInsertAfter(8) x y cx cy flags(4 cada) + padding. */
export const WINDOWPOS_SIZE = 40;
export const WINDOWPOS_INSERT_AFTER_OFFSET = 8;
export const WINDOWPOS_FLAGS_OFFSET = 32;

/**
 * Chamadas nativas não podem ser aninhadas: o koffi reutiliza a mesma área de memória
 * para os argumentos, então uma chamada feita dentro de outra (ex.: SetWindowPos dispara
 * WM_WINDOWPOSCHANGING, cujo hook lê memória via koffi) corrompe a chamada externa.
 * Todo acesso passa por guard(); o hook consulta isInNativeCall() e não age nesse intervalo.
 */
let nativeDepth = 0;
export const isInNativeCall = (): boolean => nativeDepth > 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- funções do koffi são dinâmicas
function guard(fn: (...args: any[]) => any): (...args: any[]) => any {
  return (...args) => {
    nativeDepth++;
    try {
      return fn(...args);
    } finally {
      nativeDepth--;
    }
  };
}

const user32 = koffi.load('user32.dll');
const kernel32 = koffi.load('kernel32.dll');

const FindWindowW = guard(user32.func('intptr_t __stdcall FindWindowW(str16 cls, str16 name)'));
const GetWindowLongPtrW = guard(
  user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)'),
);
const SetWindowLongPtrW = guard(
  user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)'),
);
const SetWindowPos = guard(
  user32.func(
    'bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)',
  ),
);
const RegisterWindowMessageW = guard(
  user32.func('uint32_t __stdcall RegisterWindowMessageW(str16 name)'),
);
const IsWindow = guard(user32.func('bool __stdcall IsWindow(intptr_t hwnd)'));
// Duas assinaturas do mesmo símbolo: ler de um endereço e escrever num endereço.
const ReadMemory = guard(
  kernel32.func('void __stdcall RtlMoveMemory(_Out_ void *dest, intptr_t src, size_t len)'),
);
const WriteMemory = guard(
  kernel32.func('void __stdcall RtlMoveMemory(intptr_t dest, const void *src, size_t len)'),
);

const asNumber = (v: number | bigint): number => Number(v);

export function findWindow(className: string): number {
  return asNumber(FindWindowW(className, null));
}

export function isWindow(hwnd: number): boolean {
  return hwnd !== 0 && Boolean(IsWindow(hwnd));
}

export function getExStyle(hwnd: number): number {
  return asNumber(GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
}

export function setExStyle(hwnd: number, style: number): void {
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style);
}

export function getOwner(hwnd: number): number {
  return asNumber(GetWindowLongPtrW(hwnd, GWLP_HWNDPARENT));
}

/** Define o dono (owner) da janela — não confundir com janela filha (WS_CHILD). */
export function setOwner(hwnd: number, owner: number): void {
  SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, owner);
}

export function setWindowPos(hwnd: number, insertAfter: number, flags: number): boolean {
  return Boolean(SetWindowPos(hwnd, insertAfter, 0, 0, 0, 0, flags));
}

export function registerWindowMessage(name: string): number {
  return asNumber(RegisterWindowMessageW(name));
}

export function readMemory(address: bigint, length: number): Buffer {
  const out = Buffer.alloc(length);
  ReadMemory(out, address, length);
  return out;
}

export function writeMemory(address: bigint, data: Buffer): void {
  WriteMemory(address, data, data.length);
}
