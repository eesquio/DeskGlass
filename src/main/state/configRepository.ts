import { join } from 'node:path';
import { CONFIG_VERSION, configSchema, defaultConfig, type ConfigDocument } from '@shared/config';
import { createJsonRepository } from '../storage/jsonRepository';
import type { Migration } from '../storage/migrations';
import type { DocumentRepository } from '../storage/repository';

/** Migrações de `config.json`. v0 = arquivo sem schemaVersion (nunca publicado). */
export const configMigrations: Migration[] = [{ from: 0, migrate: () => defaultConfig() }];

export function createConfigRepository(dataDir: string): DocumentRepository<ConfigDocument> {
  return createJsonRepository<ConfigDocument>({
    filePath: join(dataDir, 'config.json'),
    backupDir: join(dataDir, 'backups'),
    currentVersion: CONFIG_VERSION,
    migrations: configMigrations,
    schema: configSchema,
    defaults: defaultConfig,
  });
}
