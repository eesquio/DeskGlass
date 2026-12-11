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
