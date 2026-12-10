import { randomUUID } from 'node:crypto';
import { createCard, setCardPlacement } from '@shared/cards';
import type { CardInstance } from '@shared/config';
import { initialRect, placementFromRect, topologyKey } from '@shared/placement';
import type { DisplayInfo } from '@shared/types';
import { getManifest } from '@widgets/manifests';
import { screen } from 'electron';

/** Monta um card novo no monitor onde está o cursor, com os padrões do widget. */
export function newCard(
  widgetType: string,
  existingCount: number,
  displays: DisplayInfo[],
  themeId: string,
): CardInstance {
  const manifest = getManifest(widgetType);
  if (!manifest) throw new Error(`Widget desconhecido: ${widgetType}`);
  const now = Date.now();
  const cursor = screen.getCursorScreenPoint();
  const inside = (d: DisplayInfo) =>
    cursor.x >= d.bounds.x &&
    cursor.x < d.bounds.x + d.bounds.width &&
    cursor.y >= d.bounds.y &&
    cursor.y < d.bounds.y + d.bounds.height;
  const display = displays.find(inside) ?? displays.find((d) => d.primary) ?? displays[0];
  if (!display) throw new Error('Nenhum monitor disponível');
  const rect = initialRect(display, manifest.size.default, existingCount);
  return setCardPlacement(
    createCard({
      id: randomUUID(),
      widgetType,
      layout: manifest.defaultLayout,
      config: manifest.defaultConfig as Record<string, unknown>,
      now,
      themeId,
    }),
    topologyKey(displays),
    placementFromRect(rect, displays, now),
  );
}
