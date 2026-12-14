import { randomBytes } from 'node:crypto';
import { mkdir, open, rename as fsRename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export interface AtomicWriteOptions {
  /** Substituível nos testes. */
  rename?: (from: string, to: string) => Promise<void>;
  /** Total de tentativas do rename (padrão 5). */
  attempts?: number;
  /** Espera base entre tentativas, multiplicada pelo número da tentativa (padrão 50 ms). */
  retryDelayMs?: number;
}

// Antivírus e indexador do Windows seguram o arquivo por instantes.
const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(err: unknown): boolean {
  return (
    typeof err === 'object' && err !== null && RETRYABLE.has((err as { code?: string }).code ?? '')
  );
}

/**
 * Grava `content` em `filePath` sem nunca deixar o arquivo pela metade:
 * escreve num temporário na mesma pasta, força o flush para o disco (fsync)
 * e só então renomeia por cima do original.
 */
export async function atomicWriteFile(
  filePath: string,
  content: string | Uint8Array,
  options: AtomicWriteOptions = {},
): Promise<void> {
  const rename = options.rename ?? fsRename;
  const attempts = options.attempts ?? 5;
  const delay = options.retryDelayMs ?? 50;
  const dir = dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tmp = join(dir, `.${basename(filePath)}.${randomBytes(6).toString('hex')}.tmp`);

  try {
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(content);
      await handle.sync();
    } finally {
      await handle.close();
    }
    for (let attempt = 1; ; attempt++) {
      try {
        await rename(tmp, filePath);
        return;
      } catch (err) {
        if (attempt >= attempts || !isRetryable(err)) throw err;
        await sleep(delay * attempt);
      }
    }
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}
