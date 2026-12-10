import { DEFAULT_THEME_ID, isBuiltinTheme, type CustomTheme } from './appearance';
import type { ConfigDocument } from './config';

/** Operações sobre os temas próprios guardados em `config.json` (puras). */

export function addCustomTheme(doc: ConfigDocument, theme: CustomTheme): ConfigDocument {
  return { ...doc, themes: [...doc.themes, theme] };
}

export function renameCustomTheme(doc: ConfigDocument, id: string, name: string): ConfigDocument {
  if (isBuiltinTheme(id) || !doc.themes.some((t) => t.id === id)) return doc;
  return { ...doc, themes: doc.themes.map((t) => (t.id === id ? { ...t, name } : t)) };
}

/** Apaga o tema; cards que o usavam voltam ao Vidro fosco e mantêm seus ajustes. */
export function removeCustomTheme(doc: ConfigDocument, id: string): ConfigDocument {
  if (isBuiltinTheme(id)) return doc;
  return {
    ...doc,
    themes: doc.themes.filter((t) => t.id !== id),
    cards: doc.cards.map((c) =>
      c.appearance.themeId === id
        ? { ...c, appearance: { ...c.appearance, themeId: DEFAULT_THEME_ID } }
        : c,
    ),
    settings:
      doc.settings.defaultThemeId === id
        ? { ...doc.settings, defaultThemeId: DEFAULT_THEME_ID }
        : doc.settings,
  };
}

/** Aplica o tema a todos os cards (sem ajustes) e o torna o padrão dos cards novos. */
export function applyThemeToAll(doc: ConfigDocument, themeId: string): ConfigDocument {
  return {
    ...doc,
    cards: doc.cards.map((c) => ({ ...c, appearance: { themeId, overrides: {} } })),
    settings: { ...doc.settings, defaultThemeId: themeId },
  };
}
