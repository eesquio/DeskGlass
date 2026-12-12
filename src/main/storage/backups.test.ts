import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { latestBackups, rotateBackups } from './backups';

let dir: string;
let source: string;
let backupDir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'deskglass-backup-'));
  source = join(dir, 'config.json');
  backupDir = join(dir, 'backups');
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('rotateBackups', () => {
  it('copia o arquivo para a pasta de backups com data e hora no nome', async () => {
    await writeFile(source, '{"v":1}');
    const now = new Date(2026, 11, 10, 16, 5, 7, 9);
    const created = await rotateBackups({ sourceFile: source, backupDir, keep: 10, now });
    expect(created).toBe(join(backupDir, 'config-20261210-160507-009.json'));
    expect(await readFile(created!, 'utf8')).toBe('{"v":1}');
  });

  it('mantém só os N backups mais recentes', async () => {
    await writeFile(source, 'x');
    for (let i = 0; i < 12; i++) {
      await rotateBackups({
        sourceFile: source,
        backupDir,
        keep: 10,
        now: new Date(2026, 0, 1 + i),
      });
    }
    const files = (await readdir(backupDir)).sort();
    expect(files).toHaveLength(10);
    expect(files[0]).toBe('config-20260103-000000-000.json');
  });

  it('keep 0: não copia e apaga os backups que já existiam (dados que não devem ter cópias)', async () => {
    await writeFile(source, 'segredo');
    await rotateBackups({ sourceFile: source, backupDir, keep: 2, now: new Date(2026, 0, 1) });
    await writeFile(join(dir, 'outro.json'), 'x');
    await rotateBackups({
      sourceFile: join(dir, 'outro.json'),
      backupDir,
      keep: 2,
      now: new Date(2026, 0, 1),
    });
    const created = await rotateBackups({
      sourceFile: source,
      backupDir,
      keep: 0,
      now: new Date(),
    });
    expect(created).toBeNull();
    expect(await latestBackups(source, backupDir)).toEqual([]);
    expect(await readdir(backupDir)).toHaveLength(1); // o backup do outro documento fica
  });

  it('não faz nada quando o arquivo de origem não existe', async () => {
    const created = await rotateBackups({
      sourceFile: source,
      backupDir,
      keep: 10,
      now: new Date(),
    });
    expect(created).toBeNull();
  });

  it('ignora arquivos de outros documentos na mesma pasta', async () => {
    await writeFile(source, 'x');
    await rotateBackups({
      sourceFile: join(dir, 'notes.json'),
      backupDir,
      keep: 1,
      now: new Date(),
    });
    await writeFile(join(dir, 'notes.json'), 'n');
    await rotateBackups({
      sourceFile: join(dir, 'notes.json'),
      backupDir,
      keep: 1,
      now: new Date(2026, 0, 1),
    });
    await rotateBackups({ sourceFile: source, backupDir, keep: 1, now: new Date(2026, 0, 2) });
    await rotateBackups({ sourceFile: source, backupDir, keep: 1, now: new Date(2026, 0, 3) });
    expect((await readdir(backupDir)).sort()).toEqual([
      'config-20260103-000000-000.json',
      'notes-20260101-000000-000.json',
    ]);
  });
});

describe('latestBackups', () => {
  it('lista os backups de um documento do mais novo para o mais antigo', async () => {
    await writeFile(source, 'x');
    await rotateBackups({ sourceFile: source, backupDir, keep: 10, now: new Date(2026, 0, 1) });
    await rotateBackups({ sourceFile: source, backupDir, keep: 10, now: new Date(2026, 0, 2) });
    expect(await latestBackups(source, backupDir)).toEqual([
      join(backupDir, 'config-20260102-000000-000.json'),
      join(backupDir, 'config-20260101-000000-000.json'),
    ]);
  });
});
