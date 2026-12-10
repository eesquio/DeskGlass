import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { resolveWidgetConfig, resolveLayout } from './config';
import type { WidgetManifest } from './manifest';

const schema = z.object({ hour12: z.boolean(), seconds: z.boolean() });
const manifest: WidgetManifest<z.infer<typeof schema>> = {
  id: 'fake',
  name: 'Falso',
  description: 'teste',
  icon: '⏰',
  size: {
    min: { width: 100, height: 60 },
    max: { width: 800, height: 600 },
    default: { width: 200, height: 100 },
  },
  layouts: [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ],
  defaultLayout: 'a',
  configSchema: schema,
  defaultConfig: { hour12: false, seconds: true },
};

describe('resolveWidgetConfig', () => {
  it('completa campos ausentes com os padrões do widget', () => {
    expect(resolveWidgetConfig(manifest, { hour12: true })).toEqual({
      hour12: true,
      seconds: true,
    });
  });

  it('volta aos padrões quando a configuração salva é inválida', () => {
    expect(resolveWidgetConfig(manifest, { hour12: 'sim' })).toEqual(manifest.defaultConfig);
  });
});

describe('resolveLayout', () => {
  it('mantém um modelo existente', () => {
    expect(resolveLayout(manifest, 'b')).toBe('b');
  });

  it('usa o modelo padrão quando o salvo não existe mais', () => {
    expect(resolveLayout(manifest, 'removido')).toBe('a');
  });
});
