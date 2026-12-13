import type { BackupResult } from '@shared/backup';
import type { Logger } from '../storage/repository';
import type { Backup, ParsedBackup } from './backupFile';

/** Arquivo grande demais para ser um backup do DeskGlass. */
export class FileTooBigError extends Error {}

export interface BackupDeps {
  /** Dados gravados por uma versão mais nova do app: nada pode ser substituído. */
  isReadOnly(): boolean;
  pickSave(): Promise<string | null>;
  pickOpen(): Promise<string | null>;
  read(path: string): Promise<string>;
  write(path: string, text: string): Promise<void>;
  /** Estado atual como arquivo de backup. */
  serialize(includeClipboard: boolean): string;
  parse(text: string): ParsedBackup;
  confirm(backup: Backup): Promise<boolean>;
  /** Onde guardar a cópia do que existe antes de importar. */
  safetyPath(): string;
  apply(backup: Backup): Promise<void>;
  logger?: Logger;
}

export function createBackupService(deps: BackupDeps) {
  let busy = false;

  /** Um pedido por vez: dois diálogos abertos poderiam importar um por cima do outro. */
  async function exclusive(task: () => Promise<BackupResult>): Promise<BackupResult> {
    if (busy) return { status: 'canceled' };
    busy = true;
    try {
      return await task();
    } catch (error) {
      if (error instanceof FileTooBigError) return { status: 'invalid', reason: 'too-big' };
      deps.logger?.warn('Falha no backup', error);
      return { status: 'failed' };
    } finally {
      busy = false;
    }
  }

  return {
    export: (includeClipboard: boolean) =>
      exclusive(async () => {
        const path = await deps.pickSave();
        if (!path) return { status: 'canceled' };
        await deps.write(path, deps.serialize(includeClipboard));
        return { status: 'done', path };
      }),

    import: () =>
      exclusive(async () => {
        if (deps.isReadOnly()) return { status: 'invalid', reason: 'read-only' };
        const path = await deps.pickOpen();
        if (!path) return { status: 'canceled' };
        const parsed = deps.parse(await deps.read(path));
        if (!parsed.ok) return { status: 'invalid', reason: parsed.reason };
        if (!(await deps.confirm(parsed.backup))) return { status: 'canceled' };
        // Sem esta cópia não se importa: é o caminho de volta. O histórico da área de
        // transferência fica fora dela (o que é limpo não pode sobrar em backups/).
        const safety = deps.safetyPath();
        await deps.write(safety, deps.serialize(false));
        await deps.apply(parsed.backup);
        return { status: 'done', path: safety };
      }),
  };
}
