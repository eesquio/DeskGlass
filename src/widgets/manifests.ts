import type { WidgetManifest } from './manifest';

// Descobre todos os widgets: cada pasta com um manifest.ts entra automaticamente.
const modules = import.meta.glob<{ manifest: WidgetManifest<unknown> }>('./*/manifest.ts', {
  eager: true,
});

export const manifests: readonly WidgetManifest<unknown>[] = Object.values(modules)
  .map((m) => m.manifest)
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

export function getManifest(id: string): WidgetManifest<unknown> | undefined {
  return manifests.find((m) => m.id === id);
}
