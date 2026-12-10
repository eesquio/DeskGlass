import type { ComponentType } from 'react';
import type { Size } from '@shared/types';
import type { WidgetManifest } from './manifest';

export type { WidgetManifest } from './manifest';

export interface CardProps<C> {
  config: C;
  layout: string;
  size: Size;
}

export interface ConfigPanelProps<C> {
  config: C;
  layout: string;
  onChange(config: C): void;
}

/** Widget completo, usado pelos renderers (host dos cards e configurações). */
export interface WidgetDefinition<C = unknown> extends WidgetManifest<C> {
  Card: ComponentType<CardProps<C>>;
  ConfigPanel?: ComponentType<ConfigPanelProps<C>>;
}
