import type { WidgetDefinition } from '../types';
import { manifest, type ShoppingConfig } from './manifest';
import { ShoppingCard } from './ShoppingCard';
import { ShoppingConfigPanel } from './ShoppingConfigPanel';

export const definition: WidgetDefinition<ShoppingConfig> = {
  ...manifest,
  Card: ShoppingCard,
  ConfigPanel: ShoppingConfigPanel,
};
