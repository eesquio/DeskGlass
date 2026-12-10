import type { WidgetDefinition } from '../types';
import { manifest, type TasksConfig } from './manifest';
import { TasksCard } from './TasksCard';
import { TasksConfigPanel } from './TasksConfigPanel';

export const definition: WidgetDefinition<TasksConfig> = {
  ...manifest,
  Card: TasksCard,
  ConfigPanel: TasksConfigPanel,
};
