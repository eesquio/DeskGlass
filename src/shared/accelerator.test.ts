import { describe, expect, it } from 'vitest';
import { acceleratorFromKey, formatAccelerator, type KeyInput } from './accelerator';

const key = (code: string, mods: Partial<KeyInput> = {}, k = code): KeyInput => ({
  key: k,
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('acceleratorFromKey', () => {
  it('Ctrl+Alt+Shift+E vira o accelerator do Electron', () => {
    expect(acceleratorFromKey(key('KeyE', { ctrlKey: true, altKey: true, shiftKey: true }))).toBe(
      'Control+Alt+Shift+E',
    );
  });

  it('teclas de função, números e setas', () => {
    expect(acceleratorFromKey(key('F5', { ctrlKey: true }))).toBe('Control+F5');
    expect(acceleratorFromKey(key('Digit7', { altKey: true }))).toBe('Alt+7');
    expect(acceleratorFromKey(key('ArrowUp', { metaKey: true, altKey: true }))).toBe(
      'Alt+Super+Up',
    );
  });

  it('só modificadores ainda não formam um atalho', () => {
    expect(acceleratorFromKey(key('ControlLeft', { ctrlKey: true }, 'Control'))).toBeNull();
  });

  it('exige Ctrl, Alt ou Win: Shift+letra é digitação comum', () => {
    expect(acceleratorFromKey(key('KeyE', { shiftKey: true }))).toBeNull();
    expect(acceleratorFromKey(key('KeyE'))).toBeNull();
  });

  it('tecla sem equivalente conhecido é recusada', () => {
    expect(acceleratorFromKey(key('IntlBackslash', { ctrlKey: true }))).toBeNull();
  });
});

describe('formatAccelerator', () => {
  it('mostra os nomes das teclas como no teclado', () => {
    expect(formatAccelerator('Control+Alt+Shift+E')).toBe('Ctrl + Alt + Shift + E');
    expect(formatAccelerator('Alt+Super+Up')).toBe('Alt + Win + ↑');
  });
});
