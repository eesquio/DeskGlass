import type { WidgetDefinition } from '../types';
import { CountdownCard } from './CountdownCard';
import { CountdownConfigPanel } from './CountdownConfigPanel';
import { manifest, type CountdownConfig } from './manifest';

export const definition: WidgetDefinition<CountdownConfig> = {
  ...manifest,
  Card: CountdownCard,
  ConfigPanel: CountdownConfigPanel,
};
