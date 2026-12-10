import type { z } from 'zod';
import type { SizeLimits } from '@shared/types';

/** Parte pura de um widget (sem React): importável pelo processo principal. */
export interface WidgetManifest<C = unknown> {
  id: string;
  name: string;
  description: string;
  /** Emoji exibido na galeria e no menu da bandeja. */
  icon: string;
  size: SizeLimits;
  layouts: readonly { id: string; name: string }[];
  defaultLayout: string;
  configSchema: z.ZodType<C>;
  defaultConfig: C;
  /** O widget tem campos de texto e precisa receber foco de teclado. */
  needsKeyboard?: boolean;
}
