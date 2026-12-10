import { describe, expect, it } from 'vitest';
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  appearanceVars,
  effectiveRadius,
  findTheme,
  resolveAppearance,
  type AppearanceStyle,
  type CustomTheme,
} from './appearance';

const base: AppearanceStyle = findTheme(DEFAULT_THEME_ID, []).style;

const custom: CustomTheme = {
  id: 'tema-meu',
  name: 'Meu tema',
  style: { ...base, background: '#336699', radius: 4 },
};

describe('temas prontos', () => {
  it('tem os cinco temas pedidos, com ids únicos', () => {
    expect(BUILTIN_THEMES.map((t) => t.name)).toEqual([
      'Vidro fosco',
      'Escuro',
      'Claro',
      'Neon',
      'Minimalista',
    ]);
    expect(new Set(BUILTIN_THEMES.map((t) => t.id)).size).toBe(5);
  });
});

describe('resolveAppearance', () => {
  it('ajustes do card sobrepõem o tema', () => {
    const style = resolveAppearance({ themeId: 'escuro', overrides: { radius: 30 } }, []);
    expect(style.radius).toBe(30);
    expect(style.background).toBe(findTheme('escuro', []).style.background);
  });

  it('tema desconhecido (ex.: tema próprio apagado) cai no Vidro fosco', () => {
    expect(resolveAppearance({ themeId: 'nao-existe', overrides: {} }, [])).toEqual(base);
  });

  it('encontra tema próprio', () => {
    const style = resolveAppearance({ themeId: 'tema-meu', overrides: {} }, [custom]);
    expect(style.background).toBe('#336699');
    expect(style.radius).toBe(4);
  });

  it('ignora ajustes indefinidos', () => {
    const style = resolveAppearance({ themeId: 'escuro', overrides: { radius: undefined } }, []);
    expect(style.radius).toBe(findTheme('escuro', []).style.radius);
  });
});

describe('appearanceVars', () => {
  it('converte cor e opacidade do fundo em rgba', () => {
    const vars = appearanceVars({ ...base, background: '#1a2b3c', opacity: 0.4 });
    expect(vars['--dg-bg']).toBe('rgba(26, 43, 60, 0.4)');
  });

  it('sem sombra não reserva margem em volta do card', () => {
    const vars = appearanceVars({ ...base, blur: 'nenhum', shadow: 'nenhuma' });
    expect(vars['--dg-inset']).toBe('0px');
    expect(vars['--dg-shadow']).toBe('none');
  });

  it('sombra externa sem desfoque reserva margem para a sombra caber na janela', () => {
    const vars = appearanceVars({ ...base, blur: 'nenhum', shadow: 'forte' });
    expect(vars['--dg-inset']).not.toBe('0px');
    expect(vars['--dg-shadow']).toContain('rgba(0, 0, 0');
  });

  it('com desfoque a sombra externa é desligada (o recorte da janela a cortaria)', () => {
    const vars = appearanceVars({ ...base, blur: 'acrilico', shadow: 'suave' });
    expect(vars['--dg-inset']).toBe('0px');
    expect(vars['--dg-shadow']).toBe('none');
  });

  it('brilho é interno e funciona com desfoque', () => {
    const vars = appearanceVars({ ...base, blur: 'vidro', shadow: 'brilho' });
    expect(vars['--dg-shadow']).toMatch(/^inset /);
    expect(vars['--dg-inset']).toBe('0px');
  });

  it('texto sobre destaque claro fica escuro e vice-versa', () => {
    expect(appearanceVars({ ...base, accentColor: '#ffffff' })['--dg-on-accent']).toBe('#0d1220');
    expect(appearanceVars({ ...base, accentColor: '#1d2a80' })['--dg-on-accent']).toBe('#ffffff');
  });

  it('fundo quase invisível sem desfoque ganha sombra no texto para continuar legível', () => {
    const light = appearanceVars({ ...base, blur: 'nenhum', opacity: 0, textColor: '#ffffff' });
    expect(light['--dg-text-shadow']).toContain('rgba(0, 0, 0');
    const dark = appearanceVars({ ...base, blur: 'nenhum', opacity: 0, textColor: '#111111' });
    expect(dark['--dg-text-shadow']).toContain('rgba(255, 255, 255');
    expect(appearanceVars({ ...base, opacity: 0.6 })['--dg-text-shadow']).toBe('none');
  });

  it('aplica fonte, escala, raio e borda', () => {
    const vars = appearanceVars({
      ...base,
      blur: 'nenhum',
      fontFamily: 'mono',
      fontScale: 1.2,
      radius: 9,
      borderWidth: 2,
      borderColor: '#ff0000',
      borderOpacity: 0.5,
    });
    expect(vars['--dg-font']).toContain('Cascadia');
    expect(vars['--dg-font-scale']).toBe('1.2');
    expect(vars['--dg-radius']).toBe('9px');
    expect(vars['--dg-border-width']).toBe('2px');
    expect(vars['--dg-border']).toBe('rgba(255, 0, 0, 0.5)');
  });
});

describe('effectiveRadius', () => {
  it('sem desfoque o raio é livre', () => {
    expect(effectiveRadius({ ...base, blur: 'nenhum', radius: 23 })).toBe(23);
  });

  it('com desfoque segue os cantos que o Windows desenha (0, 4 ou 8)', () => {
    const r = (radius: number) => effectiveRadius({ ...base, blur: 'acrilico', radius });
    expect([r(0), r(1), r(2), r(4), r(5), r(6), r(18), r(32)]).toEqual([0, 0, 4, 4, 4, 8, 8, 8]);
  });

  it('as variáveis CSS usam o raio efetivo', () => {
    expect(appearanceVars({ ...base, blur: 'vidro', radius: 18 })['--dg-radius']).toBe('8px');
  });
});
