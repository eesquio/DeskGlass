import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_ID, findTheme } from './appearance';
import { createCard } from './cards';
import { defaultConfig, type ConfigDocument } from './config';
import { addCustomTheme, applyThemeToAll, removeCustomTheme, renameCustomTheme } from './themes';

const style = findTheme('escuro', []).style;

function docWith(...themeIds: string[]): ConfigDocument {
  const doc = defaultConfig();
  doc.cards = themeIds.map((themeId, i) => ({
    ...createCard({ id: `c${i}`, widgetType: 'clock', layout: 'digital', config: {}, now: i }),
    appearance: { themeId, overrides: { radius: 3 } },
  }));
  return doc;
}

describe('operações de temas próprios', () => {
  it('adiciona e renomeia', () => {
    let doc = addCustomTheme(defaultConfig(), { id: 't1', name: 'Azul', style });
    doc = renameCustomTheme(doc, 't1', 'Azul escuro');
    expect(doc.themes).toEqual([{ id: 't1', name: 'Azul escuro', style }]);
  });

  it('renomear tema pronto não faz nada', () => {
    const doc = defaultConfig();
    expect(renameCustomTheme(doc, 'escuro', 'X')).toBe(doc);
  });

  it('apagar tema próprio devolve os cards ao Vidro fosco mantendo os ajustes', () => {
    let doc = addCustomTheme(docWith('t1', 'escuro'), { id: 't1', name: 'Azul', style });
    doc = { ...doc, settings: { ...doc.settings, defaultThemeId: 't1' } };
    doc = removeCustomTheme(doc, 't1');
    expect(doc.themes).toEqual([]);
    expect(doc.cards.map((c) => c.appearance.themeId)).toEqual([DEFAULT_THEME_ID, 'escuro']);
    expect(doc.cards[0]?.appearance.overrides).toEqual({ radius: 3 });
    expect(doc.settings.defaultThemeId).toBe(DEFAULT_THEME_ID);
  });

  it('aplicar a todos troca o tema, limpa os ajustes e vira o padrão dos cards novos', () => {
    const doc = applyThemeToAll(docWith('escuro', 'claro'), 'neon');
    expect(doc.cards.map((c) => c.appearance)).toEqual([
      { themeId: 'neon', overrides: {} },
      { themeId: 'neon', overrides: {} },
    ]);
    expect(doc.settings.defaultThemeId).toBe('neon');
  });
});
