import { copyFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

const pad = (n: number, size = 2) => String(n).padStart(size, '0');

/** `YYYYMMDD-HHmmss-SSS` no horário local: ordem alfabética = ordem cronológica. */
export function timestamp(d: Date): string {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${pad(d.getMilliseconds(), 3)}`
  );
}

const stemOf = (file: string) => basename(file, extname(file));
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Backups de um documento, do mais novo para o mais antigo (caminhos completos). */
export async function latestBackups(sourceFile: string, backupDir: string): Promise<string[]> {
  let names: string[];
  try {
    names = await readdir(backupDir);
  } catch {
    return [];
  }
  const pattern = new RegExp(`^${escapeRegex(stemOf(sourceFile))}-\\d{8}-\\d{6}-\\d{3}\\.json$`);
  return names
    .filter((n) => pattern.test(n))
    .sort()
    .reverse()
    .map((n) => join(backupDir, n));
}

export interface RotateBackupsOptions {
  sourceFile: string;
  backupDir: string;
  /** Quantos backups deste documento manter (0 = nenhum, e apaga os que houver). */
  keep: number;
  now: Date;
}

/**
 * Copia `sourceFile` para `backupDir/<nome>-<data>.json` e remove os backups mais
 * antigos além de `keep`. Retorna o caminho criado ou `null` se não havia origem.
 * Os backups são cópias gerenciadas pelo app; o arquivo do usuário nunca é apagado aqui.
 */
export async function rotateBackups(opts: RotateBackupsOptions): Promise<string | null> {
  if (opts.keep <= 0) {
    // Documento sem cópias de segurança (ex.: histórico da área de transferência, que pode ter
    // senhas): apaga as que tenham ficado de antes.
    const old = await latestBackups(opts.sourceFile, opts.backupDir);
    await Promise.all(old.map((file) => rm(file, { force: true })));
    return null;
  }
  if (!(await exists(opts.sourceFile))) return null;
  await mkdir(opts.backupDir, { recursive: true });
  const dest = join(opts.backupDir, `${stemOf(opts.sourceFile)}-${timestamp(opts.now)}.json`);
  const tmp = `${dest}.tmp`;
  await copyFile(opts.sourceFile, tmp);
  await rename(tmp, dest);
  const all = await latestBackups(opts.sourceFile, opts.backupDir);
  await Promise.all(all.slice(opts.keep).map((file) => rm(file, { force: true })));
  return dest;
}
