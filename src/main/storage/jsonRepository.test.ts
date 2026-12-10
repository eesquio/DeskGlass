import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createJsonRepository } from './jsonRepository';
import type { Migration } from './migrations';

const schema = z.object({
  schemaVersion: z.literal(2),
  items: z.array(z.string()),
  title: z.string().default('sem título'),
});
type Doc = z.infer<typeof schema>;

const migrations: Migration[] = [
  { from: 1, migrate: (d) => ({ ...(d as object), items: (d as { lista: string[] }).lista }) },
];

const silent = { info: () => {}, warn: () => {} };
let dir: string;
let filePath: string;
let backupDir: string;

function repo(extra: Partial<Parameters<typeof createJsonRepository<Doc>>[0]> = {}) {
  return createJsonRepository<Doc>({
    filePath,
    backupDir,
    currentVersion: 2,
    migrations,
    schema,
    defaults: () => ({ schemaVersion: 2, items: [], title: 'padrão' }),
    debounceMs: 10,
    logger: silent,
    ...extra,
  });
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'deskglass-repo-'));
  filePath = join(dir, 'config.json');
  backupDir = join(dir, 'backups');
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('createJsonRepository', () => {
  it('retorna os padrões quando o arquivo não existe', async () => {
    expect(await repo().load()).toEqual({ schemaVersion: 2, items: [], title: 'padrão' });
  });

  it('grava e relê os dados', async () => {
    const r = repo();
    await r.load();
    r.save({ schemaVersion: 2, items: ['a'], title: 't' });
    await r.flush();
    expect(await repo().load()).toEqual({ schemaVersion: 2, items: ['a'], title: 't' });
  });

  it('agrupa várias gravações seguidas em uma só (debounce)', async () => {
    let writes = 0;
    const r = repo({
      write: async (path, content) => {
        writes++;
        await writeFile(path, content);
      },
    });
    await r.load();
    for (let i = 0; i < 5; i++) r.save({ schemaVersion: 2, items: [String(i)], title: 't' });
    await sleep(60);
    expect(writes).toBe(1);
    expect(JSON.parse(await readFile(filePath, 'utf8')).items).toEqual(['4']);
  });

  it('flush grava imediatamente o que está pendente', async () => {
    const r = repo({ debounceMs: 10_000 });
    await r.load();
    r.save({ schemaVersion: 2, items: ['x'], title: 't' });
    await r.flush();
    expect(JSON.parse(await readFile(filePath, 'utf8')).items).toEqual(['x']);
  });

  it('preenche campos ausentes com os padrões do schema', async () => {
    await writeFile(filePath, JSON.stringify({ schemaVersion: 2, items: ['a'] }));
    expect((await repo().load()).title).toBe('sem título');
  });

  it('migra dados antigos', async () => {
    await writeFile(filePath, JSON.stringify({ schemaVersion: 1, lista: ['velho'] }));
    const data = await repo().load();
    expect(data.items).toEqual(['velho']);
    expect(data.schemaVersion).toBe(2);
  });

  it('faz backup do arquivo existente ao carregar', async () => {
    await writeFile(filePath, JSON.stringify({ schemaVersion: 2, items: [] }));
    await repo().load();
    expect(await readdir(backupDir)).toHaveLength(1);
  });

  it('arquivo corrompido: preserva o arquivo ruim e carrega o backup válido mais novo', async () => {
    await mkdir(backupDir);
    await writeFile(
      join(backupDir, 'config-20261201-000000-000.json'),
      JSON.stringify({ schemaVersion: 2, items: ['antigo'] }),
    );
    await writeFile(
      join(backupDir, 'config-20261209-000000-000.json'),
      JSON.stringify({ schemaVersion: 2, items: ['recente'] }),
    );
    await writeFile(filePath, '{"schemaVersion":2,"items":["trunc');
    const data = await repo().load();
    expect(data.items).toEqual(['recente']);
    const files = await readdir(dir);
    expect(files.some((f) => /^config\.corrompido-\d{8}-\d{6}-\d{3}\.json$/.test(f))).toBe(true);
  });

  it('pula backups também corrompidos', async () => {
    await mkdir(backupDir);
    await writeFile(
      join(backupDir, 'config-20261201-000000-000.json'),
      JSON.stringify({ schemaVersion: 2, items: ['bom'] }),
    );
    await writeFile(join(backupDir, 'config-20261209-000000-000.json'), 'lixo');
    await writeFile(filePath, 'lixo');
    expect((await repo().load()).items).toEqual(['bom']);
  });

  it('estrutura inválida conta como corrompido', async () => {
    await writeFile(filePath, JSON.stringify({ schemaVersion: 2, items: 'não é lista' }));
    const data = await repo().load();
    expect(data.items).toEqual([]);
    expect((await readdir(dir)).some((f) => f.startsWith('config.corrompido-'))).toBe(true);
  });

  it('dados de uma versão mais nova: somente leitura, nunca sobrescreve', async () => {
    const future = JSON.stringify({ schemaVersion: 9, items: ['futuro'] });
    await writeFile(filePath, future);
    const r = repo();
    await r.load();
    expect(r.readOnly).toBe(true);
    r.save({ schemaVersion: 2, items: [], title: '' });
    await r.flush();
    expect(await readFile(filePath, 'utf8')).toBe(future);
  });
});
