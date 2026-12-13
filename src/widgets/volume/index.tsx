import type { WidgetDefinition } from '../types';
import { manifest, type VolumeConfig } from './manifest';
import { VolumeCard } from './VolumeCard';
import { VolumeConfigPanel } from './VolumeConfigPanel';

export const definition: WidgetDefinition<VolumeConfig> = {
  ...manifest,
  Card: VolumeCard,
  ConfigPanel: VolumeConfigPanel,
};
