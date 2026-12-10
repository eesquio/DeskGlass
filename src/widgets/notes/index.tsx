import type { WidgetDefinition } from '../types';
import { manifest, type NotesConfig } from './manifest';
import { NotesCard } from './NotesCard';
import { NotesConfigPanel } from './NotesConfigPanel';

export const definition: WidgetDefinition<NotesConfig> = {
  ...manifest,
  Card: NotesCard,
  ConfigPanel: NotesConfigPanel,
};
