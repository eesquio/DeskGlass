import { describe, expect, it } from 'vitest';
import {
  isPrivateClipboard,
  PRIVATE_CLIPBOARD_FORMATS,
  readClipboardSafely,
} from './clipboardPolicy';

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

describe('readClipboardSafely', () => {
  const source = (texts: string[], marks = none) => {
    let seq = 1;
    return {
      sequence: () => seq,
      marks: () => marks,
      // Simula outro programa copiando enquanto o texto é lido.
      readText: async () => {
        const text = texts.shift() ?? '';
        if (texts.length) seq++;
        return text;
      },
    };
  };

  it('devolve o texto de uma cópia comum', async () => {
    await expect(readClipboardSafely(source(['olá']))).resolves.toBe('olá');
  });

  it('cópia privada: nem lê o texto', async () => {
    const s = { ...source(['senha']), readText: async () => expect.fail('leu o texto') };
    await expect(
      readClipboardSafely({ ...s, marks: () => ({ ...none, excludeFromMonitor: true }) }),
    ).resolves.toBeNull();
  });

  it('a área de transferência mudou durante a leitura: descarta (o próximo aviso confere de novo)', async () => {
    await expect(readClipboardSafely(source(['senha', 'depois']))).resolves.toBeNull();
  });
});
