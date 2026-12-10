import type { CSSProperties } from 'react';
import { appearanceVars, type AppearanceStyle } from '@shared/appearance';

/** Props da superfície do card (`.dg-card`) para uma aparência resolvida. */
export function cardSurfaceProps(style: AppearanceStyle): {
  style: CSSProperties;
  'data-blur': AppearanceStyle['blur'];
} {
  return { style: appearanceVars(style) as CSSProperties, 'data-blur': style.blur };
}
