import { describe, expect, it } from 'vitest';
import { CONFIG_VERSION, configSchema } from '@shared/config';
import { runMigrations } from '../storage/migrations';
import { configMigrations } from './configRepository';

/** `config.json` como a versão 0.1.0 grava (schemaVersion 1). */
const v1 = {
  schemaVersion: 1,
  settings: { autostart: true, editShortcut: 'Control+Alt+K', cardsVisible: false },
  cards: [
    {
      id: 'a',
      widgetType: 'clock',
      layout: 'flip',
      config: { hour12: true, seconds: true },
      appearance: { themeId: 'vidro-fosco' },
      locked: true,
      placements: {
        'Gigabyte M32Q | M27Q': {
          monitorKey: 'Gigabyte M32Q',
          anchorX: 'right',
          anchorY: 'bottom',
          offsetX: 40,
          offsetY: 30,
          width: 420,
          height: 140,
          areaWidth: 2560,
          areaHeight: 1392,
          updatedAt: 123,
        },
      },
      createdAt: 99,
    },
  ],
};

describe('migração do config.json', () => {
  it('v1 (0.1.0) → atual preserva cards, posições e configurações', () => {
    const result = runMigrations(structuredClone(v1), configMigrations, CONFIG_VERSION);
    expect(result.migrated).toBe(true);
    const doc = configSchema.parse(result.data);
    expect(doc.schemaVersion).toBe(CONFIG_VERSION);
    expect(doc.settings).toMatchObject(v1.settings);
    expect(doc.settings.defaultThemeId).toBe('vidro-fosco');
    expect(doc.themes).toEqual([]);
    const [card] = doc.cards;
    const [original] = v1.cards;
    expect(card).toMatchObject({
      ...original,
      appearance: { themeId: 'vidro-fosco', overrides: {} },
    });
  });

  it('v1 com aparência ausente ou inválida recebe o tema padrão', () => {
    const raw = structuredClone(v1) as { cards: Record<string, unknown>[] };
    delete raw.cards[0]!['appearance'];
    const doc = configSchema.parse(runMigrations(raw, configMigrations, CONFIG_VERSION).data);
    expect(doc.cards[0]?.appearance).toEqual({ themeId: 'vidro-fosco', overrides: {} });
  });
});
