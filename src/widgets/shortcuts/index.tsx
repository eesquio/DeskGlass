import type { WidgetDefinition } from '../types';
import { manifest, type ShortcutsConfig } from './manifest';
import { ShortcutsCard } from './ShortcutsCard';
import { ShortcutsConfigPanel } from './ShortcutsConfigPanel';

export const definition: WidgetDefinition<ShortcutsConfig> = {
  ...manifest,
  Card: ShortcutsCard,
  ConfigPanel: ShortcutsConfigPanel,
};
