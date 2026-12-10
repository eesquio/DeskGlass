import type { WidgetDefinition } from '../types';
import { ClockCard } from './ClockCard';
import { ClockConfigPanel } from './ClockConfigPanel';
import { manifest, type ClockConfig } from './manifest';

export const definition: WidgetDefinition<ClockConfig> = {
  ...manifest,
  Card: ClockCard,
  ConfigPanel: ClockConfigPanel,
};
