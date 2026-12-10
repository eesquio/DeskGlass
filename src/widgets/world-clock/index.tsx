import type { WidgetDefinition } from '../types';
import { manifest, type WorldClockConfig } from './manifest';
import { WorldClockCard } from './WorldClockCard';
import { WorldClockConfigPanel } from './WorldClockConfigPanel';

export const definition: WidgetDefinition<WorldClockConfig> = {
  ...manifest,
  Card: WorldClockCard,
  ConfigPanel: WorldClockConfigPanel,
};
