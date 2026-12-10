import type { WidgetDefinition } from '../types';
import { DateCard } from './DateCard';
import { DateConfigPanel } from './DateConfigPanel';
import { manifest, type DateConfig } from './manifest';

export const definition: WidgetDefinition<DateConfig> = {
  ...manifest,
  Card: DateCard,
  ConfigPanel: DateConfigPanel,
};
