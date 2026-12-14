import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { app, nativeImage } from 'electron';
import { MAX_COPY_BYTES, type ShortcutCopy } from '@widgets/shortcuts/main';
import type { HelperClient } from '../services/helper';
import { atomicWriteFile } from '../storage/atomicWrite';

/** Lado pedido ao Windows: nítido até com o ícone no tamanho máximo numa tela em 150%. */
const ICON_SIZE = 192;

/**
 * Arquivos dos atalhos rápidos. As cópias próprias ficam nos dados (e no backup); a pasta
 * `shortcut-cache` só tem os arquivos que o Windows precisa para abrir e é refeita quando falta.
 */
export function createShortcutFiles(dataDir: string, helper: HelperClient) {
  return {
    async readCopy(path: string): Promise<string | null> {
      const info = await stat(path);
      if (!info.isFile() || info.size === 0 || info.size > MAX_COPY_BYTES) return null;
      return (await readFile(path)).toString('base64');
    },

    async writeCopy({ ext, data }: ShortcutCopy): Promise<string> {
      const content = Buffer.from(data, 'base64');
      // O nome vem do conteúdo: cópias iguais dividem o arquivo, e nada dos dados vira caminho.
      const name = createHash('sha256').update(content).digest('hex').slice(0, 32) + ext;
      const path = join(dataDir, 'shortcut-cache', name);
      const current = await readFile(path).catch(() => null);
      if (!current?.equals(content)) await atomicWriteFile(path, content);
      return path;
    },

    async fileIcon(path: string): Promise<string | null> {
      try {
        const { size, data } = await helper.request<{ size: number; data: string }>(
          'icon.get',
          10_000,
          { path, size: ICON_SIZE },
        );
        const bitmap = Buffer.from(data, 'base64');
        return nativeImage.createFromBitmap(bitmap, { width: size, height: size }).toDataURL();
      } catch {
        // Sem o helper: o ícone de 32 px do Electron.
        return (await app.getFileIcon(path, { size: 'large' })).toDataURL();
      }
    },
  };
}
