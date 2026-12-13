import type { WidgetDefinition } from '../types';
import { manifest, type SysTogglesConfig } from './manifest';
import { SysTogglesCard } from './SysTogglesCard';
import { SysTogglesConfigPanel } from './SysTogglesConfigPanel';

export const definition: WidgetDefinition<SysTogglesConfig> = {
  ...manifest,
  Card: SysTogglesCard,
  ConfigPanel: SysTogglesConfigPanel,
};
