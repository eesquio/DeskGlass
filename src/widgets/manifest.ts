import type { z } from 'zod';
import type { Size, SizeLimits } from '@shared/types';

/** Parte pura de um widget (sem React): importável pelo processo principal. */
export interface WidgetManifest<C = unknown> {
  id: string;
  name: string;
  description: string;
  /** Emoji exibido na galeria e no menu da bandeja. */
  icon: string;
  size: SizeLimits;
  /** Modelos; `size` é o tamanho sugerido ao escolher o modelo (ex.: analógico é quadrado). */
  layouts: readonly { id: string; name: string; size?: Size }[];
  defaultLayout: string;
  configSchema: z.ZodType<C>;
  defaultConfig: C;
  /** O widget tem campos de texto e precisa receber foco de teclado. */
  needsKeyboard?: boolean;
}
