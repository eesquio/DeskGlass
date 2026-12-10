import type { DisplayInfo, Placement, RawDisplay, Rect, Size, SizeLimits } from './types';

/**
 * Posicionamento dos cards por monitor (lógica pura, sem Electron).
 * Coordenadas em DIP. Calcular uma posição nunca altera os placements salvos:
 * só mover/redimensionar grava, e apenas na topologia atual.
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Atribui a cada monitor uma chave estável: o nome, com `#n` quando repetido. */
export function assignMonitorKeys(displays: readonly RawDisplay[]): DisplayInfo[] {
  const labelOf = (d: RawDisplay) => d.label.trim() || `monitor-${d.id}`;
  const groups = new Map<string, RawDisplay[]>();
  for (const d of displays) {
    const label = labelOf(d);
    groups.set(label, [...(groups.get(label) ?? []), d]);
  }
  return displays.map((d) => {
    const label = labelOf(d);
    const group = groups.get(label)!;
    if (group.length === 1) return { ...d, key: label };
    const ordered = [...group].sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
    return { ...d, key: `${label}#${ordered.indexOf(d) + 1}` };
  });
}

/** Identifica o conjunto de monitores conectados, independente da ordem. */
export function topologyKey(displays: readonly DisplayInfo[]): string {
  return displays
    .map((d) => d.key)
    .sort()
    .join(' | ');
}

function intersectionArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function centerDistance(a: Rect, b: Rect): number {
  return Math.hypot(
    a.x + a.width / 2 - (b.x + b.width / 2),
    a.y + a.height / 2 - (b.y + b.height / 2),
  );
}

function primaryOf(displays: readonly DisplayInfo[]): DisplayInfo {
  const first = displays[0];
  if (!first) throw new Error('Nenhum monitor disponível');
  return displays.find((d) => d.primary) ?? first;
}

/** Monitor que contém a maior parte do retângulo (ou o mais próximo, se nenhum contém). */
export function displayForRect(rect: Rect, displays: readonly DisplayInfo[]): DisplayInfo {
  let best = primaryOf(displays);
  let bestArea = -1;
  for (const d of displays) {
    const area = intersectionArea(rect, d.workArea);
    if (area > bestArea) {
      best = d;
      bestArea = area;
    }
  }
  if (bestArea > 0) return best;
  return [...displays].sort(
    (a, b) => centerDistance(rect, a.workArea) - centerDistance(rect, b.workArea),
  )[0]!;
}

/** Converte a posição atual de um card em placement ancorado nas bordas mais próximas. */
export function placementFromRect(
  rect: Rect,
  displays: readonly DisplayInfo[],
  now: number,
): Placement {
  const display = displayForRect(rect, displays);
  const wa = display.workArea;
  const left = rect.x - wa.x;
  const right = wa.x + wa.width - (rect.x + rect.width);
  const top = rect.y - wa.y;
  const bottom = wa.y + wa.height - (rect.y + rect.height);
  return {
    monitorKey: display.key,
    anchorX: left <= right ? 'left' : 'right',
    anchorY: top <= bottom ? 'top' : 'bottom',
    offsetX: left <= right ? left : right,
    offsetY: top <= bottom ? top : bottom,
    width: rect.width,
    height: rect.height,
    areaWidth: wa.width,
    areaHeight: wa.height,
    updatedAt: now,
  };
}

function rectFromPlacement(p: Placement, area: Rect, scaleX = 1, scaleY = 1): Rect {
  const offsetX = p.offsetX * scaleX;
  const offsetY = p.offsetY * scaleY;
  return {
    x: p.anchorX === 'left' ? area.x + offsetX : area.x + area.width - offsetX - p.width,
    y: p.anchorY === 'top' ? area.y + offsetY : area.y + area.height - offsetY - p.height,
    width: p.width,
    height: p.height,
  };
}

/** Limita o retângulo ao tamanho do widget e à área visível; arredonda para pixels inteiros. */
export function clampRect(rect: Rect, area: Rect, limits: SizeLimits): Rect {
  const width = Math.round(
    Math.min(clamp(rect.width, limits.min.width, limits.max.width), area.width),
  );
  const height = Math.round(
    Math.min(clamp(rect.height, limits.min.height, limits.max.height), area.height),
  );
  return {
    x: Math.round(clamp(rect.x, area.x, area.x + area.width - width)),
    y: Math.round(clamp(rect.y, area.y, area.y + area.height - height)),
    width,
    height,
  };
}

export interface PlacementSource {
  placements: Readonly<Record<string, Placement>>;
}

export interface ResolvedPlacement {
  rect: Rect;
  monitorKey: string;
  /** exact: topologia atual · monitor: outra topologia, mesmo monitor · fallback: reposicionado. */
  source: 'exact' | 'monitor' | 'fallback';
}

/** Decide onde mostrar um card com os monitores conectados agora. */
export function resolvePlacement(
  card: PlacementSource,
  displays: readonly DisplayInfo[],
  limits: SizeLimits,
): ResolvedPlacement {
  const byKey = new Map(displays.map((d) => [d.key, d]));

  const exact = card.placements[topologyKey(displays)];
  const exactDisplay = exact && byKey.get(exact.monitorKey);
  if (exact && exactDisplay) {
    return {
      rect: clampRect(
        rectFromPlacement(exact, exactDisplay.workArea),
        exactDisplay.workArea,
        limits,
      ),
      monitorKey: exactDisplay.key,
      source: 'exact',
    };
  }

  const byRecency = Object.values(card.placements).sort((a, b) => b.updatedAt - a.updatedAt);
  for (const p of byRecency) {
    const display = byKey.get(p.monitorKey);
    if (display) {
      return {
        rect: clampRect(rectFromPlacement(p, display.workArea), display.workArea, limits),
        monitorKey: display.key,
        source: 'monitor',
      };
    }
  }

  const primary = primaryOf(displays);
  const area = primary.workArea;
  const latest = byRecency[0];
  const rect = latest
    ? rectFromPlacement(
        latest,
        area,
        latest.areaWidth > 0 ? area.width / latest.areaWidth : 1,
        latest.areaHeight > 0 ? area.height / latest.areaHeight : 1,
      )
    : {
        x: area.x + (area.width - limits.default.width) / 2,
        y: area.y + (area.height - limits.default.height) / 2,
        width: limits.default.width,
        height: limits.default.height,
      };
  return { rect: clampRect(rect, area, limits), monitorKey: primary.key, source: 'fallback' };
}

const CASCADE_STEP = 24;
const CASCADE_LENGTH = 8;

/** Posição de um card novo: centro da área de trabalho, em cascata a cada card adicionado. */
export function initialRect(display: DisplayInfo, size: Size, index: number): Rect {
  const area = display.workArea;
  const offset = (index % CASCADE_LENGTH) * CASCADE_STEP;
  return {
    x: Math.round(area.x + (area.width - size.width) / 2 + offset),
    y: Math.round(area.y + (area.height - size.height) / 2 + offset),
    width: size.width,
    height: size.height,
  };
}
