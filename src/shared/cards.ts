import { z } from 'zod';
import { DEFAULT_THEME_ID, appearanceSchema, type CardInstance } from './config';
import type { Placement } from './types';

export interface NewCardInput {
  id: string;
  widgetType: string;
  layout: string;
  config: Record<string, unknown>;
  now: number;
}

export function createCard(input: NewCardInput): CardInstance {
  return {
    id: input.id,
    widgetType: input.widgetType,
    layout: input.layout,
    config: input.config,
    appearance: { themeId: DEFAULT_THEME_ID },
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
    appearance: appearanceSchema.partial().optional(),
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
