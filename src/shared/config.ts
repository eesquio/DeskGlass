import { z } from 'zod';

/** Versão atual do formato de `config.json`. Mudou o formato? Incremente e escreva a migração. */
export const CONFIG_VERSION = 1;

export const DEFAULT_EDIT_SHORTCUT = 'Control+Alt+Shift+E';
export const DEFAULT_THEME_ID = 'vidro-fosco';

const placementSchema = z.object({
  monitorKey: z.string(),
  anchorX: z.enum(['left', 'right']),
  anchorY: z.enum(['top', 'bottom']),
  offsetX: z.number(),
  offsetY: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  areaWidth: z.number(),
  areaHeight: z.number(),
  updatedAt: z.number(),
});

export const appearanceSchema = z.object({
  themeId: z.string().default(DEFAULT_THEME_ID),
});

export const cardSchema = z.object({
  id: z.string().min(1),
  widgetType: z.string().min(1),
  layout: z.string(),
  config: z.record(z.string(), z.unknown()).default({}),
  appearance: appearanceSchema.default({ themeId: DEFAULT_THEME_ID }),
  locked: z.boolean().default(false),
  placements: z.record(z.string(), placementSchema).default({}),
  createdAt: z.number(),
});

export const settingsSchema = z.object({
  autostart: z.boolean().default(false),
  editShortcut: z.string().default(DEFAULT_EDIT_SHORTCUT),
  cardsVisible: z.boolean().default(true),
});

export const configSchema = z.object({
  schemaVersion: z.literal(CONFIG_VERSION),
  settings: settingsSchema.default({
    autostart: false,
    editShortcut: DEFAULT_EDIT_SHORTCUT,
    cardsVisible: true,
  }),
  cards: z.array(cardSchema).default([]),
});

export type CardAppearance = z.infer<typeof appearanceSchema>;
export type CardInstance = z.infer<typeof cardSchema>;
export type AppSettings = z.infer<typeof settingsSchema>;
export type ConfigDocument = z.infer<typeof configSchema>;

export function defaultConfig(): ConfigDocument {
  return configSchema.parse({ schemaVersion: CONFIG_VERSION });
}
