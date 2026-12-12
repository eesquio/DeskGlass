import type { WidgetDefinition } from '../types';
import { DiskNetCard } from './DiskNetCard';
import { DiskNetConfigPanel } from './DiskNetConfigPanel';
import { manifest, type DiskNetConfig } from './manifest';

export const definition: WidgetDefinition<DiskNetConfig> = {
  ...manifest,
  Card: DiskNetCard,
  ConfigPanel: DiskNetConfigPanel,
};
