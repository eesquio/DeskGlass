import { readFile, rename } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import type { z } from 'zod';
import { atomicWriteFile } from './atomicWrite';
import { latestBackups, rotateBackups, timestamp } from './backups';
import { runMigrations, type Migration } from './migrations';
import type { DocumentRepository, Logger } from './repository';

export interface JsonRepositoryOptions<T> {
  filePath: string;
  backupDir: string;
  currentVersion: number;
  migrations: readonly Migration[];
  schema: z.ZodType<T>;
  defaults: () => T;
  /** Intervalo máximo entre um `save` e a gravação (padrão 400 ms). */
  debounceMs?: number;
  /** Backups mantidos por documento (padrão 10). */
  keepBackups?: number;
  logger?: Logger;
  /** Substituível nos testes; padrão: gravação atômica. */
  write?: (path: string, content: string) => Promise<void>;
  now?: () => Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

type ParseResult<T> = { ok: true; data: T; fromFuture: boolean } | { ok: false; error: unknown };

export function createJsonRepository<T>(opts: JsonRepositoryOptions<T>): DocumentRepository<T> {
  const logger = opts.logger ?? console;
  const write = opts.write ?? ((path, content) => atomicWriteFile(path, content));
  const now = opts.now ?? (() => new Date());
  const debounceMs = opts.debounceMs ?? 400;
  const keep = opts.keepBackups ?? 10;

  let readOnly = false;
  let pending: T | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();
  let lastBackupAt = 0;

  function parse(text: string): ParseResult<T> {
    try {
      const migrated = runMigrations(JSON.parse(text), opts.migrations, opts.currentVersion);
      if (migrated.fromFuture) {
        const loose = opts.schema.safeParse(migrated.data);
        return { ok: true, data: loose.success ? loose.data : opts.defaults(), fromFuture: true };
      }
      const result = opts.schema.safeParse(migrated.data);
      if (!result.success) return { ok: false, error: result.error };
      return { ok: true, data: result.data, fromFuture: false };
    } catch (error) {
      return { ok: false, error };
    }
  }

  async function backup(): Promise<void> {
    try {
      await rotateBackups({
        sourceFile: opts.filePath,
        backupDir: opts.backupDir,
        keep,
        now: now(),
      });
      lastBackupAt = now().getTime();
    } catch (error) {
      logger.warn(`Não foi possível criar backup de ${opts.filePath}`, error);
    }
  }

  async function recoverFromCorruption(error: unknown): Promise<T> {
    const stem = basename(opts.filePath, extname(opts.filePath));
    const quarantined = join(dirname(opts.filePath), `${stem}.corrompido-${timestamp(now())}.json`);
    logger.warn(`Arquivo ilegível; preservado como ${quarantined}`, error);
    await rename(opts.filePath, quarantined);

    for (const candidate of await latestBackups(opts.filePath, opts.backupDir)) {
      const parsed = parse(await readFile(candidate, 'utf8').catch(() => ''));
      if (parsed.ok && !parsed.fromFuture) {
        logger.info(`Dados restaurados do backup ${candidate}`);
        // Restaura já, para que um novo início não caia nos padrões.
        await write(opts.filePath, JSON.stringify(parsed.data, null, 2));
        return parsed.data;
      }
    }
    logger.warn('Nenhum backup válido encontrado; usando valores padrão');
    return opts.defaults();
  }

  async function writeNow(): Promise<void> {
    if (pending === undefined || readOnly) return;
    const data = pending;
    pending = undefined;
    try {
      if (now().getTime() - lastBackupAt > DAY_MS) await backup();
      await write(opts.filePath, JSON.stringify(data, null, 2));
    } catch (error) {
      logger.warn(`Falha ao gravar ${opts.filePath}; nova tentativa no próximo salvamento`, error);
      pending ??= data;
    }
  }

  function enqueueWrite(): Promise<void> {
    writing = writing.then(writeNow);
    return writing;
  }

  return {
    get readOnly() {
      return readOnly;
    },

    async load() {
      let text: string;
      try {
        text = await readFile(opts.filePath, 'utf8');
      } catch (error) {
        if ((error as { code?: string }).code === 'ENOENT') return opts.defaults();
        throw error;
      }
      const parsed = parse(text);
      if (!parsed.ok) return recoverFromCorruption(parsed.error);
      if (parsed.fromFuture) {
        readOnly = true;
        logger.warn(`${opts.filePath} foi gravado por uma versão mais nova; abrindo sem gravar`);
        return parsed.data;
      }
      await backup();
      return parsed.data;
    },

    save(data) {
      if (readOnly) {
        logger.warn(`Gravação ignorada: ${opts.filePath} está em modo somente leitura`);
        return;
      }
      pending = data;
      timer ??= setTimeout(() => {
        timer = undefined;
        void enqueueWrite();
      }, debounceMs);
    },

    async flush() {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      await enqueueWrite();
    },
  };
}
