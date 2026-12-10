import { globalShortcut } from 'electron';

let current: string | null = null;

/**
 * Registra o atalho global do modo de edição, trocando o anterior.
 * Retorna false se o atalho for inválido ou já estiver em uso por outro programa.
 */
export function registerEditShortcut(accelerator: string, onTrigger: () => void): boolean {
  if (current) globalShortcut.unregister(current);
  current = null;
  try {
    if (!globalShortcut.register(accelerator, onTrigger)) return false;
    current = accelerator;
    return true;
  } catch {
    return false;
  }
}
