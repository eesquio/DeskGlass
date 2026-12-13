import { join } from 'node:path';
import {
  CONFIG_VERSION,
  DEFAULT_THEME_ID,
  configSchema,
  defaultConfig,
  type ConfigDocument,
} from '@shared/config';
import { createJsonRepository } from '../storage/jsonRepository';
import type { Migration } from '../storage/migrations';
import type { DocumentRepository } from '../storage/repository';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** v1 (0.1.0) → v2 (0.2.0): aparência ganha ajustes por card, temas próprios e tema padrão. */
function migrateV1(data: unknown): unknown {
  const doc = isRecord(data) ? data : {};
  const cards = Array.isArray(doc['cards']) ? doc['cards'] : [];
  return {
    ...doc,
    settings: {
      ...(isRecord(doc['settings']) ? doc['settings'] : {}),
      defaultThemeId: DEFAULT_THEME_ID,
    },
    cards: cards.map((card: unknown) => {
      if (!isRecord(card)) return card;
      const old = isRecord(card['appearance']) ? card['appearance'] : {};
      const themeId = typeof old['themeId'] === 'string' ? old['themeId'] : DEFAULT_THEME_ID;
      return { ...card, appearance: { themeId, overrides: {} } };
    }),
    themes: [],
  };
}

/** Migrações de `config.json`. v0 = arquivo sem schemaVersion (nunca publicado). */
export const configMigrations: Migration[] = [
  { from: 0, migrate: () => ({ ...defaultConfig(), schemaVersion: 1 }) },
  { from: 1, migrate: migrateV1 },
];

/** Formato de `config.json`, também usado para conferir um backup importado. */
export const configSpec = {
  id: 'config',
  version: CONFIG_VERSION,
  schema: configSchema,
  migrations: configMigrations,
};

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
