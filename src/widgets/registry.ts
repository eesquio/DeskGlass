import type { WidgetDefinition } from './types';

// Descobre todos os widgets (com componentes React): cada pasta com index.tsx entra sozinha.
const modules = import.meta.glob<{ definition: WidgetDefinition<unknown> }>('./*/index.tsx', {
  eager: true,
});

export const widgets: readonly WidgetDefinition<unknown>[] = Object.values(modules)
  .map((m) => m.definition)
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

export function getWidget(id: string): WidgetDefinition<unknown> | undefined {
  return widgets.find((w) => w.id === id);
}
