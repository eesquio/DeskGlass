import { z } from 'zod';
import { styleOverridesSchema } from './appearance';
import { DEFAULT_THEME_ID, type CardInstance } from './config';
import type { Placement, Size } from './types';

export interface NewCardInput {
  id: string;
  widgetType: string;
  layout: string;
  config: Record<string, unknown>;
  now: number;
  /** Tema inicial (padrão: Vidro fosco). */
  themeId?: string;
}

export function createCard(input: NewCardInput): CardInstance {
  return {
    id: input.id,
    widgetType: input.widgetType,
    layout: input.layout,
    config: input.config,
    appearance: { themeId: input.themeId ?? DEFAULT_THEME_ID, overrides: {} },
    locked: false,
    placements: {},
    createdAt: input.now,
  };
}

/** Alterações que a interface pode pedir para um card (validadas no processo principal). */
export const cardPatchSchema = z
  .object({
    layout: z.string().min(1).optional(),
    config: z.record(z.string(), z.unknown()).optional(),
    locked: z.boolean().optional(),
    /** `overrides` substitui os ajustes do card por inteiro. */
    appearance: z
      .object({
        themeId: z.string().min(1).max(100).optional(),
        overrides: styleOverridesSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export type CardPatch = z.infer<typeof cardPatchSchema>;

export function applyCardPatch(card: CardInstance, patch: CardPatch): CardInstance {
  return {
    ...card,
    ...(patch.layout !== undefined && { layout: patch.layout }),
    ...(patch.config !== undefined && { config: patch.config }),
    ...(patch.locked !== undefined && { locked: patch.locked }),
    ...(patch.appearance !== undefined && {
      appearance: { ...card.appearance, ...patch.appearance },
    }),
  };
}

export function setCardPlacement(
  card: CardInstance,
  topology: string,
  placement: Placement,
): CardInstance {
  return { ...card, placements: { ...card.placements, [topology]: placement } };
}

/** Nomes para listar cards: o nome do widget, numerado quando há mais de um do mesmo tipo. */
export function cardDisplayNames(
  cards: readonly Pick<CardInstance, 'id' | 'widgetType'>[],
  nameOf: (widgetType: string) => string,
): Map<string, string> {
  const seen = new Map<string, number>();
  const names = new Map<string, string>();
  for (const card of cards) {
    const n = (seen.get(card.widgetType) ?? 0) + 1;
    seen.set(card.widgetType, n);
    const name = nameOf(card.widgetType);
    names.set(card.id, n === 1 ? name : `${name} ${n}`);
  }
  return names;
}

/** Tamanho com que o card foi visto por último (placement mais recente). */
export function currentCardSize(card: CardInstance, fallback: Size): Size {
  let latest: Placement | undefined;
  for (const p of Object.values(card.placements)) {
    if (!latest || p.updatedAt > latest.updatedAt) latest = p;
  }
  return latest ? { width: latest.width, height: latest.height } : fallback;
}
