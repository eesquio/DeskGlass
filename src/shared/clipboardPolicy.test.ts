import { describe, expect, it } from 'vitest';
import { isPrivateClipboard, PRIVATE_CLIPBOARD_FORMATS } from './clipboardPolicy';

const none = { excludeFromMonitor: false, viewerIgnore: false, canIncludeInHistory: null };

describe('isPrivateClipboard', () => {
  it('cópia comum entra no histórico', () => {
    expect(isPrivateClipboard(none)).toBe(false);
    expect(isPrivateClipboard({ ...none, canIncludeInHistory: 1 })).toBe(false);
  });

  it('respeita as marcas que os gerenciadores de senha põem na cópia', () => {
    expect(isPrivateClipboard({ ...none, excludeFromMonitor: true })).toBe(true);
    expect(isPrivateClipboard({ ...none, viewerIgnore: true })).toBe(true);
    expect(isPrivateClipboard({ ...none, canIncludeInHistory: 0 })).toBe(true);
  });

  it('nomes exatos dos formatos documentados pelo Windows', () => {
    expect(PRIVATE_CLIPBOARD_FORMATS).toEqual({
      excludeFromMonitor: 'ExcludeClipboardContentFromMonitorProcessing',
      viewerIgnore: 'Clipboard Viewer Ignore',
      canIncludeInHistory: 'CanIncludeInClipboardHistory',
    });
  });
});
