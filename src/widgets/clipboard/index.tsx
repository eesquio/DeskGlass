import type { WidgetDefinition } from '../types';
import { ClipboardCard } from './ClipboardCard';
import { ClipboardConfigPanel } from './ClipboardConfigPanel';
import { manifest, type ClipboardConfig } from './manifest';

export const definition: WidgetDefinition<ClipboardConfig> = {
  ...manifest,
  Card: ClipboardCard,
  ConfigPanel: ClipboardConfigPanel,
};
