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

const GetAsyncKeyState = guard(user32.func('int16_t __stdcall GetAsyncKeyState(int key)'));

/** Algum botão do mouse está pressionado agora (em qualquer janela)? */
export function mouseButtonDown(): boolean {
  // 1 = esquerdo, 2 = direito (físicos: quem inverte os botões arrasta com o outro).
  return [1, 2].some((key) => (asNumber(GetAsyncKeyState(key)) & 0x8000) !== 0);
}

// ---------- Composição (desfoque atrás da janela) ----------
// SetWindowCompositionAttribute não é documentada, mas é estável desde o Windows 10 e usada por
// vários utilitários (TranslucentTB, Rainmeter). Sem ela não há como desfocar o que está atrás.
const dwmapi = koffi.load('dwmapi.dll');

export const ACCENT_DISABLED = 0;
export const ACCENT_ENABLE_BLURBEHIND = 3;
export const ACCENT_ENABLE_ACRYLICBLURBEHIND = 4;
const WCA_ACCENT_POLICY = 19;

const AccentPolicy = koffi.struct('DG_ACCENT_POLICY', {
  AccentState: 'int',
  AccentFlags: 'int',
  GradientColor: 'uint32_t',
  AnimationId: 'int',
});
// Registrada pelo nome: usada na assinatura de SetWindowCompositionAttribute abaixo.
koffi.struct('DG_WINDOWCOMPOSITIONATTRIBDATA', {
  Attrib: 'int',
  pvData: 'void *',
  cbData: 'size_t',
});
// O ponteiro para ACCENT_POLICY vai como 'void *' (memória alocada pelo koffi).
const SetWindowCompositionAttribute = guard(
  user32.func(
    'bool __stdcall SetWindowCompositionAttribute(intptr_t hwnd, DG_WINDOWCOMPOSITIONATTRIBDATA *data)',
  ),
);
const DwmSetWindowAttribute = guard(
  dwmapi.func(
    'int32_t __stdcall DwmSetWindowAttribute(intptr_t hwnd, uint32_t attr, const void *value, uint32_t size)',
  ),
);

/** Liga/desliga o desfoque do que está atrás da janela. `tint` em 0xAABBGGRR. */
export function setAccent(hwnd: number, state: number, tint: number, flags = 0): boolean {
  const policy = koffi.alloc(AccentPolicy, 1);
  try {
    koffi.encode(policy, AccentPolicy, {
      AccentState: state,
      AccentFlags: flags,
      GradientColor: tint >>> 0,
      AnimationId: 0,
    });
    return Boolean(
      SetWindowCompositionAttribute(hwnd, {
        Attrib: WCA_ACCENT_POLICY,
        pvData: policy,
        cbData: koffi.sizeof(AccentPolicy),
      }),
    );
  } finally {
    koffi.free(policy);
  }
}

export const DWMWA_WINDOW_CORNER_PREFERENCE = 33;
export const DWMWCP_DONOTROUND = 1;
export const DWMWCP_ROUND = 2;
export const DWMWCP_ROUNDSMALL = 3;

export function setDwmInt(hwnd: number, attr: number, value: number): number {
  const buf = Buffer.alloc(4);
  buf.writeInt32LE(value);
  return Number(DwmSetWindowAttribute(hwnd, attr, buf, 4));
}

export const DWMWA_BORDER_COLOR = 34;
export const DWMWA_COLOR_NONE = 0xfffffffe;

// ---------- Área de transferência ----------
// AddClipboardFormatListener faz o Windows mandar WM_CLIPBOARDUPDATE a cada cópia: sem varredura.

export const WM_CLIPBOARDUPDATE = 0x031d;

const AddClipboardFormatListener = guard(
  user32.func('bool __stdcall AddClipboardFormatListener(intptr_t hwnd)'),
);
const RemoveClipboardFormatListener = guard(
  user32.func('bool __stdcall RemoveClipboardFormatListener(intptr_t hwnd)'),
);
const RegisterClipboardFormatW = guard(
  user32.func('uint32_t __stdcall RegisterClipboardFormatW(str16 name)'),
);
const IsClipboardFormatAvailable = guard(
  user32.func('bool __stdcall IsClipboardFormatAvailable(uint32_t format)'),
);

const GetClipboardSequenceNumber = guard(
  user32.func('uint32_t __stdcall GetClipboardSequenceNumber()'),
);

/** Muda a cada nova cópia na área de transferência. */
export function clipboardSequence(): number {
  return asNumber(GetClipboardSequenceNumber());
}

export function addClipboardListener(hwnd: number): boolean {
  return Boolean(AddClipboardFormatListener(hwnd));
}

export function removeClipboardListener(hwnd: number): boolean {
  return Boolean(RemoveClipboardFormatListener(hwnd));
}

const clipboardFormats = new Map<string, number>();

/** O formato registrado `name` está na área de transferência? (não precisa abri-la) */
export function hasClipboardFormat(name: string): boolean {
  let id = clipboardFormats.get(name);
  if (id === undefined) {
    id = asNumber(RegisterClipboardFormatW(name));
    clipboardFormats.set(name, id);
  }
  return id !== 0 && Boolean(IsClipboardFormatAvailable(id));
}

const OpenClipboard = guard(user32.func('bool __stdcall OpenClipboard(intptr_t hwnd)'));
const CloseClipboard = guard(user32.func('bool __stdcall CloseClipboard()'));
const GetClipboardData = guard(user32.func('intptr_t __stdcall GetClipboardData(uint32_t format)'));
const GlobalLock = guard(kernel32.func('intptr_t __stdcall GlobalLock(intptr_t mem)'));
const GlobalUnlock = guard(kernel32.func('bool __stdcall GlobalUnlock(intptr_t mem)'));
const GlobalSize = guard(kernel32.func('size_t __stdcall GlobalSize(intptr_t mem)'));

/**
 * Lê um DWORD guardado no formato registrado `name`. null se o formato não existe, a área de
 * transferência está ocupada por outro programa ou o dado é menor que 4 bytes.
 */
export function readClipboardDword(hwnd: number, name: string): number | null {
  if (!hasClipboardFormat(name)) return null;
  if (!OpenClipboard(hwnd)) return null;
  try {
    const mem = GetClipboardData(clipboardFormats.get(name) ?? 0);
    if (!mem) return null;
    if (Number(GlobalSize(mem)) < 4) return null;
    const ptr = GlobalLock(mem);
    if (!ptr) return null;
    try {
      return readMemory(BigInt(ptr), 4).readUInt32LE(0);
    } finally {
      GlobalUnlock(mem);
    }
  } finally {
    CloseClipboard();
  }
}
