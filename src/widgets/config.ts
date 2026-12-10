import type { WidgetManifest } from './manifest';

/** Configuração salva do card completada com os padrões; inválida → padrões. */
export function resolveWidgetConfig<C>(manifest: WidgetManifest<C>, saved: unknown): C {
  const merged =
    typeof saved === 'object' && saved !== null
      ? { ...(manifest.defaultConfig as object), ...saved }
      : manifest.defaultConfig;
  const result = manifest.configSchema.safeParse(merged);
  return result.success ? result.data : manifest.defaultConfig;
}

/** Modelo salvo do card, ou o padrão do widget se ele não existir mais. */
export function resolveLayout(manifest: WidgetManifest<unknown>, saved: string): string {
  return manifest.layouts.some((l) => l.id === saved) ? saved : manifest.defaultLayout;
}
