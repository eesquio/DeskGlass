import type { WidgetDefinition } from '../types';
import { manifest, type TimerConfig } from './manifest';
import { TimerCard } from './TimerCard';
import { TimerConfigPanel } from './TimerConfigPanel';

export const definition: WidgetDefinition<TimerConfig> = {
  ...manifest,
  Card: TimerCard,
  ConfigPanel: TimerConfigPanel,
};
