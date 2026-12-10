import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { atomicWriteFile } from './atomicWrite';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'deskglass-atomic-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('atomicWriteFile', () => {
  it('grava o conteúdo e não deixa arquivos temporários', async () => {
    const file = join(dir, 'config.json');
    await atomicWriteFile(file, '{"a":1}');
    expect(await readFile(file, 'utf8')).toBe('{"a":1}');
    expect(await readdir(dir)).toEqual(['config.json']);
  });

  it('substitui um arquivo existente', async () => {
    const file = join(dir, 'config.json');
    await writeFile(file, 'antigo');
    await atomicWriteFile(file, 'novo');
    expect(await readFile(file, 'utf8')).toBe('novo');
  });

  it('tenta de novo quando o rename falha com EPERM (antivírus/indexador)', async () => {
    const file = join(dir, 'config.json');
    let calls = 0;
    const { rename } = await import('node:fs/promises');
    const flakyRename = async (from: string, to: string): Promise<void> => {
      calls++;
      if (calls <= 2) throw Object.assign(new Error('bloqueado'), { code: 'EPERM' });
      await rename(from, to);
    };
    await atomicWriteFile(file, 'ok', { rename: flakyRename, retryDelayMs: 1 });
    expect(calls).toBe(3);
    expect(await readFile(file, 'utf8')).toBe('ok');
  });

  it('desiste após as tentativas e remove o temporário', async () => {
    const file = join(dir, 'config.json');
    const alwaysFails = async (): Promise<void> => {
      throw Object.assign(new Error('bloqueado'), { code: 'EBUSY' });
    };
    await expect(
      atomicWriteFile(file, 'x', { rename: alwaysFails, retryDelayMs: 1 }),
    ).rejects.toThrow('bloqueado');
    expect(await readdir(dir)).toEqual([]);
  });
});
