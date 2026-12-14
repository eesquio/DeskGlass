import type { WidgetDefinition } from '../types';
import { HardwareCard } from './HardwareCard';
import { HardwareConfigPanel } from './HardwareConfigPanel';
import { manifest, type HardwareConfig } from './manifest';

export const definition: WidgetDefinition<HardwareConfig> = {
  ...manifest,
  Card: HardwareCard,
  ConfigPanel: HardwareConfigPanel,
};
