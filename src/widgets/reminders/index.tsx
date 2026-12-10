import type { WidgetDefinition } from '../types';
import { manifest, type RemindersConfig } from './manifest';
import { RemindersCard } from './RemindersCard';
import { RemindersConfigPanel } from './RemindersConfigPanel';

export const definition: WidgetDefinition<RemindersConfig> = {
  ...manifest,
  Card: RemindersCard,
  ConfigPanel: RemindersConfigPanel,
};
