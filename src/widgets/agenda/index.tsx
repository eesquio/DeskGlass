import type { WidgetDefinition } from '../types';
import { AgendaCard } from './AgendaCard';
import { AgendaConfigPanel } from './AgendaConfigPanel';
import { manifest, type AgendaConfig } from './manifest';

export const definition: WidgetDefinition<AgendaConfig> = {
  ...manifest,
  Card: AgendaCard,
  ConfigPanel: AgendaConfigPanel,
};
