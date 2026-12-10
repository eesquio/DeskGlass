import type { WidgetDefinition } from '../types';
import { manifest, type WeatherConfig } from './manifest';
import { WeatherCard } from './WeatherCard';
import { WeatherConfigPanel } from './WeatherConfigPanel';

export const definition: WidgetDefinition<WeatherConfig> = {
  ...manifest,
  Card: WeatherCard,
  ConfigPanel: WeatherConfigPanel,
};
