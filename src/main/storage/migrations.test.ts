import { describe, expect, it } from 'vitest';
import { runMigrations, type Migration } from './migrations';

const migrations: Migration[] = [
  { from: 0, migrate: (d) => ({ ...(d as object), zero: true }) },
  { from: 1, migrate: (d) => ({ ...(d as object), um: true }) },
  { from: 2, migrate: (d) => ({ ...(d as object), dois: true }) },
];

describe('runMigrations', () => {
  it('aplica as migrações em ordem até a versão atual', () => {
    const result = runMigrations({ schemaVersion: 1, x: 1 }, migrations, 3);
    expect(result).toEqual({
      data: { schemaVersion: 3, x: 1, um: true, dois: true },
      migrated: true,
      fromFuture: false,
    });
  });

  it('não altera dados que já estão na versão atual', () => {
    const data = { schemaVersion: 3, x: 1 };
    expect(runMigrations(data, migrations, 3)).toEqual({
      data,
      migrated: false,
      fromFuture: false,
    });
  });

  it('marca dados de uma versão mais nova do app sem alterá-los', () => {
    const data = { schemaVersion: 7 };
    expect(runMigrations(data, migrations, 3)).toEqual({ data, migrated: false, fromFuture: true });
  });

  it('trata dados sem schemaVersion como versão 0', () => {
    expect(runMigrations({ x: 1 }, migrations, 1).data).toEqual({
      schemaVersion: 1,
      x: 1,
      zero: true,
    });
  });

  it('falha quando falta um passo de migração', () => {
    expect(() => runMigrations({ schemaVersion: 1 }, [migrations[2]!], 3)).toThrow(
      'Migração ausente: v1 → v2',
    );
  });

  it('rejeita dados que não são objeto', () => {
    expect(() => runMigrations('texto', migrations, 3)).toThrow('Documento inválido');
  });
});
