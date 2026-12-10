import { z } from 'zod';

/**
 * Aparência dos cards: temas prontos, temas próprios e ajustes por card. Tudo aqui é puro;
 * o card aplica as variáveis CSS de `appearanceVars` e o processo principal liga o desfoque
 * nativo conforme `blur` (ver docs/integracao-desktop.md, "Desfoque").
 */

export const DEFAULT_THEME_ID = 'vidro-fosco';

export const BLUR_MODES = ['nenhum', 'vidro', 'acrilico'] as const;
export const SHADOWS = ['nenhuma', 'suave', 'forte', 'brilho'] as const;

/** Fontes que vêm com o Windows 11 (nada é baixado). */
export const FONTS = {
  sistema: {
    name: 'Sistema',
    text: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif",
    display: "'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif",
  },
  geometrica: {
    name: 'Geométrica',
    text: "Bahnschrift, 'Segoe UI', sans-serif",
    display: "Bahnschrift, 'Segoe UI', sans-serif",
  },
  serifada: {
    name: 'Serifada',
    text: "Georgia, Cambria, 'Times New Roman', serif",
    display: "Georgia, Cambria, 'Times New Roman', serif",
  },
  mono: {
    name: 'Monoespaçada',
    text: "'Cascadia Mono', Consolas, monospace",
    display: "'Cascadia Mono', Consolas, monospace",
  },
  manuscrita: {
    name: 'Manuscrita',
    text: "'Ink Free', 'Segoe Print', cursive",
    display: "'Ink Free', 'Segoe Print', cursive",
  },
} as const;

export type FontId = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as [FontId, ...FontId[]];

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, 'Cor no formato #rrggbb');

export const LIMITS = {
  radius: { min: 0, max: 32 },
  borderWidth: { min: 0, max: 4 },
  fontScale: { min: 0.8, max: 1.3 },
} as const;

export const appearanceStyleSchema = z.object({
  background: hexColor,
  /** Opacidade da cor de fundo (0 = só o desfoque/área de trabalho aparece). */
  opacity: z.number().min(0).max(1),
  blur: z.enum(BLUR_MODES),
  textColor: hexColor,
  accentColor: hexColor,
  radius: z.number().min(LIMITS.radius.min).max(LIMITS.radius.max),
  borderWidth: z.number().min(LIMITS.borderWidth.min).max(LIMITS.borderWidth.max),
  borderColor: hexColor,
  borderOpacity: z.number().min(0).max(1),
  shadow: z.enum(SHADOWS),
  fontFamily: z.enum(FONT_IDS),
  fontScale: z.number().min(LIMITS.fontScale.min).max(LIMITS.fontScale.max),
});

export type AppearanceStyle = z.infer<typeof appearanceStyleSchema>;
export type BlurMode = AppearanceStyle['blur'];
export type Shadow = AppearanceStyle['shadow'];

/** Ajustes do card por cima do tema (só os campos alterados). */
export const styleOverridesSchema = appearanceStyleSchema.partial();
export type StyleOverrides = z.infer<typeof styleOverridesSchema>;

export const themeNameSchema = z.string().trim().min(1).max(40);

export const customThemeSchema = z.object({
  id: z.string().min(1).max(100),
  name: themeNameSchema,
  style: appearanceStyleSchema,
});

export type CustomTheme = z.infer<typeof customThemeSchema>;

export interface ThemeDef {
  id: string;
  name: string;
  style: AppearanceStyle;
  builtin: boolean;
}

const builtin = (id: string, name: string, style: AppearanceStyle): ThemeDef => ({
  id,
  name,
  style,
  builtin: true,
});

export const BUILTIN_THEMES: readonly ThemeDef[] = [
  builtin(DEFAULT_THEME_ID, 'Vidro fosco', {
    background: '#141a2a',
    opacity: 0.42,
    blur: 'acrilico',
    textColor: '#f4f6ff',
    accentColor: '#8fb0ff',
    radius: 8,
    borderWidth: 1,
    borderColor: '#ffffff',
    borderOpacity: 0.16,
    shadow: 'nenhuma',
    fontFamily: 'sistema',
    fontScale: 1,
  }),
  builtin('escuro', 'Escuro', {
    background: '#101218',
    opacity: 0.86,
    blur: 'nenhum',
    textColor: '#e9ebf2',
    accentColor: '#7b8cff',
    radius: 14,
    borderWidth: 1,
    borderColor: '#ffffff',
    borderOpacity: 0.07,
    shadow: 'suave',
    fontFamily: 'sistema',
    fontScale: 1,
  }),
  builtin('claro', 'Claro', {
    background: '#f4f6fb',
    opacity: 0.62,
    blur: 'acrilico',
    textColor: '#161a24',
    accentColor: '#2f54eb',
    radius: 8,
    borderWidth: 1,
    borderColor: '#ffffff',
    borderOpacity: 0.55,
    shadow: 'nenhuma',
    fontFamily: 'sistema',
    fontScale: 1,
  }),
  builtin('neon', 'Neon', {
    background: '#08051a',
    opacity: 0.74,
    blur: 'vidro',
    textColor: '#eafcff',
    accentColor: '#2ef2ff',
    radius: 8,
    borderWidth: 1.5,
    borderColor: '#ff3df2',
    borderOpacity: 0.9,
    shadow: 'brilho',
    fontFamily: 'geometrica',
    fontScale: 1,
  }),
  builtin('minimalista', 'Minimalista', {
    background: '#000000',
    opacity: 0,
    blur: 'nenhum',
    textColor: '#ffffff',
    accentColor: '#ffffff',
    radius: 12,
    borderWidth: 0,
    borderColor: '#ffffff',
    borderOpacity: 0,
    shadow: 'nenhuma',
    fontFamily: 'sistema',
    fontScale: 1,
  }),
];

const FALLBACK = BUILTIN_THEMES[0] as ThemeDef;

/** Todos os temas: prontos primeiro, depois os próprios. */
export function allThemes(custom: readonly CustomTheme[]): ThemeDef[] {
  return [...BUILTIN_THEMES, ...custom.map((t) => ({ ...t, builtin: false }))];
}

/** Tema pelo id; desconhecido (ex.: tema próprio apagado) → Vidro fosco. */
export function findTheme(id: string, custom: readonly CustomTheme[]): ThemeDef {
  return allThemes(custom).find((t) => t.id === id) ?? FALLBACK;
}

export function isBuiltinTheme(id: string): boolean {
  return BUILTIN_THEMES.some((t) => t.id === id);
}

export function resolveAppearance(
  appearance: { themeId: string; overrides: StyleOverrides },
  custom: readonly CustomTheme[],
): AppearanceStyle {
  const style = { ...findTheme(appearance.themeId, custom).style };
  for (const [key, value] of Object.entries(appearance.overrides)) {
    if (value !== undefined) (style as Record<string, unknown>)[key] = value;
  }
  return style;
}

// ---------- Variáveis CSS ----------

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`;
}

/** Luminância relativa (WCAG), de 0 a 1. */
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const isLight = (hex: string): boolean => luminance(hex) > 0.4;

/** Raios de canto que o DWM desenha (DONOTROUND, ROUNDSMALL, ROUND), em DIP. */
export const BLUR_RADII = [0, 4, 8] as const;

/**
 * Raio que de fato aparece. Com desfoque, o DWM do Windows 11 ignora a região da janela ao
 * desenhar o fundo desfocado; o único recorte respeitado é o arredondamento do próprio DWM,
 * que só existe nestes tamanhos. O CSS acompanha para não sobrar ponta desfocada.
 */
export function effectiveRadius(style: AppearanceStyle): number {
  if (style.blur === 'nenhum') return style.radius;
  if (style.radius < 2) return 0;
  return style.radius < 6 ? 4 : 8;
}

/** Sombra que de fato aparece: com desfoque, a margem da sombra ficaria desfocada. */
export function effectiveShadow(style: AppearanceStyle): Shadow {
  if (style.blur !== 'nenhum' && (style.shadow === 'suave' || style.shadow === 'forte')) {
    return 'nenhuma';
  }
  return style.shadow;
}

/** Margem transparente reservada dentro da janela para a sombra externa caber. */
const SHADOW_SPACE: Record<Shadow, number> = { nenhuma: 0, suave: 10, forte: 18, brilho: 0 };

export function appearanceVars(style: AppearanceStyle): Record<string, string> {
  const shadow = effectiveShadow(style);
  const font = FONTS[style.fontFamily];
  const shadows: Record<Shadow, string> = {
    nenhuma: 'none',
    suave: '0 3px 10px rgba(0, 0, 0, 0.3)',
    forte: '0 8px 18px rgba(0, 0, 0, 0.5)',
    brilho: `inset 0 0 18px ${rgba(style.borderColor, 0.35)}`,
  };

  let textShadow = 'none';
  if (shadow === 'brilho') textShadow = `0 0 8px ${rgba(style.accentColor, 0.55)}`;
  else if (style.blur === 'nenhum' && style.opacity < 0.25) {
    textShadow = isLight(style.textColor)
      ? '0 1px 3px rgba(0, 0, 0, 0.55)'
      : '0 1px 2px rgba(255, 255, 255, 0.6)';
  }

  return {
    '--dg-bg': rgba(style.background, style.opacity),
    '--dg-text': style.textColor,
    '--dg-accent': style.accentColor,
    '--dg-on-accent': isLight(style.accentColor) ? '#0d1220' : '#ffffff',
    '--dg-radius': `${effectiveRadius(style)}px`,
    '--dg-border-width': `${style.borderWidth}px`,
    '--dg-border': rgba(style.borderColor, style.borderOpacity),
    '--dg-shadow': shadows[shadow],
    '--dg-inset': `${SHADOW_SPACE[shadow]}px`,
    '--dg-text-shadow': textShadow,
    '--dg-font': font.text,
    '--dg-font-display': font.display,
    '--dg-font-scale': String(style.fontScale),
  };
}
