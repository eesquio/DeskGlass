/**
 * Marcas que um programa põe na área de transferência para pedir "não guarde isto". Gerenciadores
 * de senha (KeePass, Bitwarden, 1Password…) usam essas marcas; o histórico do Windows (Win+V)
 * também as respeita. Documentadas em "Clipboard Formats" (learn.microsoft.com).
 */
export const PRIVATE_CLIPBOARD_FORMATS = {
  excludeFromMonitor: 'ExcludeClipboardContentFromMonitorProcessing',
  viewerIgnore: 'Clipboard Viewer Ignore',
  canIncludeInHistory: 'CanIncludeInClipboardHistory',
} as const;

export interface ClipboardMarks {
  excludeFromMonitor: boolean;
  viewerIgnore: boolean;
  /** Valor DWORD de CanIncludeInClipboardHistory, ou null se ausente. */
  canIncludeInHistory: number | null;
}

export function isPrivateClipboard(marks: ClipboardMarks): boolean {
  return marks.excludeFromMonitor || marks.viewerIgnore || marks.canIncludeInHistory === 0;
}

export interface ClipboardSource {
  /** GetClipboardSequenceNumber: muda a cada nova cópia. */
  sequence(): number;
  marks(): ClipboardMarks;
  readText(): Promise<string>;
}

/**
 * Lê o texto copiado só se não for privado. Se outra cópia chegar enquanto o texto é lido, o
 * texto lido pode ser dela (e ela pode ser uma senha marcada): descarta, e o aviso dessa nova
 * cópia faz a conferência de novo.
 */
export async function readClipboardSafely(source: ClipboardSource): Promise<string | null> {
  const before = source.sequence();
  if (isPrivateClipboard(source.marks())) return null;
  const text = await source.readText();
  return source.sequence() === before ? text : null;
}
