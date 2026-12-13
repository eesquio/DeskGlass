import { describe, expect, it } from 'vitest';
import { createBackupService, type BackupDeps } from './backupService';

function setup(change: Partial<BackupDeps> = {}) {
  const log: string[] = [];
  const files = new Map<string, string>();
  const deps: BackupDeps = {
    isReadOnly: () => false,
    pickSave: async () => 'C:/b.deskglass',
    pickOpen: async () => 'C:/b.deskglass',
    read: async (path) => files.get(path) ?? '',
    write: async (path, text) => {
      log.push(`grava ${path}`);
      files.set(path, text);
    },
    serialize: (clipboard) => `conteúdo clipboard=${clipboard}`,
    parse: (text) =>
      text.startsWith('conteúdo')
        ? { ok: true, backup: { appVersion: '1', createdAt: 0, config: {}, data: {} } }
        : { ok: false, reason: 'damaged' },
    confirm: async () => {
      log.push('confirma');
      return true;
    },
    safetyPath: () => 'C:/seguranca.deskglass',
    apply: async () => {
      log.push('aplica');
    },
    ...change,
  };
  return { log, files, service: createBackupService(deps) };
}

describe('backup', () => {
  it('exporta para o arquivo escolhido', async () => {
    const { files, service } = setup();
    await expect(service.export(false)).resolves.toEqual({
      status: 'done',
      path: 'C:/b.deskglass',
    });
    expect(files.get('C:/b.deskglass')).toBe('conteúdo clipboard=false');
  });

  it('importa na ordem: confere, confirma, guarda cópia do que existe, aplica', async () => {
    const { log, files, service } = setup();
    files.set('C:/b.deskglass', 'conteúdo');
    await expect(service.import()).resolves.toEqual({
      status: 'done',
      path: 'C:/seguranca.deskglass',
    });
    expect(log).toEqual(['confirma', 'grava C:/seguranca.deskglass', 'aplica']);
  });

  it('arquivo ruim: diz o motivo sem perguntar nem mudar nada', async () => {
    const { log, files, service } = setup();
    files.set('C:/b.deskglass', 'lixo');
    await expect(service.import()).resolves.toEqual({ status: 'invalid', reason: 'damaged' });
    expect(log).toEqual([]);
  });

  it('cancelar em qualquer diálogo não muda nada', async () => {
    const a = setup({ pickOpen: async () => null });
    await expect(a.service.import()).resolves.toEqual({ status: 'canceled' });
    const b = setup({ confirm: async () => false });
    b.files.set('C:/b.deskglass', 'conteúdo');
    await expect(b.service.import()).resolves.toEqual({ status: 'canceled' });
    const c = setup({ pickSave: async () => null });
    await expect(c.service.export(true)).resolves.toEqual({ status: 'canceled' });
    expect([...a.log, ...b.log, ...c.log]).toEqual([]);
  });

  it('sem conseguir guardar a cópia de segurança, não importa', async () => {
    const { log, files, service } = setup({
      write: async () => {
        throw new Error('disco cheio');
      },
    });
    files.set('C:/b.deskglass', 'conteúdo');
    await expect(service.import()).resolves.toEqual({ status: 'failed' });
    expect(log).toEqual(['confirma']);
  });

  it('dados de uma versão mais nova do app (somente leitura): recusa importar', async () => {
    const { log, service } = setup({ isReadOnly: () => true });
    await expect(service.import()).resolves.toEqual({ status: 'invalid', reason: 'read-only' });
    expect(log).toEqual([]);
  });

  it('um pedido por vez', async () => {
    let release = () => {};
    const { service } = setup({
      pickOpen: () => new Promise((r) => (release = () => r(null))),
    });
    const first = service.import();
    await expect(service.import()).resolves.toEqual({ status: 'canceled' });
    release();
    await expect(first).resolves.toEqual({ status: 'canceled' });
  });
});
