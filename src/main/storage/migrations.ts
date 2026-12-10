/** Um passo de migração: converte um documento da versão `from` para `from + 1`. */
export interface Migration {
  from: number;
  migrate(data: unknown): unknown;
}

export interface MigrationResult {
  data: unknown;
  migrated: boolean;
  /** O documento foi gravado por uma versão mais nova do app. */
  fromFuture: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Leva `raw` até `currentVersion` aplicando as migrações em sequência. */
export function runMigrations(
  raw: unknown,
  migrations: readonly Migration[],
  currentVersion: number,
): MigrationResult {
  if (!isRecord(raw)) throw new Error('Documento inválido: esperado um objeto JSON');
  const version = typeof raw['schemaVersion'] === 'number' ? raw['schemaVersion'] : 0;
  if (version > currentVersion) return { data: raw, migrated: false, fromFuture: true };
  if (version === currentVersion) return { data: raw, migrated: false, fromFuture: false };

  let data: unknown = raw;
  for (let v = version; v < currentVersion; v++) {
    const step = migrations.find((m) => m.from === v);
    if (!step) throw new Error(`Migração ausente: v${v} → v${v + 1}`);
    const next = step.migrate(data);
    if (!isRecord(next)) throw new Error(`Migração v${v} → v${v + 1} não retornou um objeto`);
    data = { ...next, schemaVersion: v + 1 };
  }
  return { data, migrated: true, fromFuture: false };
}
