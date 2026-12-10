import { DEFAULT_THEME_ID, findTheme, type AppearanceStyle } from '@shared/appearance';
import type { Size } from '@shared/types';
import { cardSurfaceProps } from './cardStyle';
import { CardContext, type CardContextValue } from './CardContext';
import { WidgetView } from './WidgetView';

interface WidgetPreviewProps {
  /** Card de verdade (mostra o conteúdo dele); sem isto, o widget usa dados de exemplo. */
  cardId?: string;
  widgetType: string;
  layout: string;
  config: unknown;
  /** Tamanho real do card (o widget é desenhado nele e reduzido para caber). */
  size: Size;
  /** Espaço disponível para a miniatura. */
  box: Size;
  /** Aparência (padrão: Vidro fosco). */
  appearance?: AppearanceStyle;
}

const DEFAULT_STYLE = findTheme(DEFAULT_THEME_ID, []).style;

const SAMPLE_CARD_ID = 'pre-visualizacao';
const contexts = new Map<string, CardContextValue>();

/** Contexto estável por card (evita redesenhar todos os widgets a cada render). */
function previewContext(cardId: string): CardContextValue {
  let value = contexts.get(cardId);
  if (!value) {
    value = { win: window, doc: document, cardId, preview: true };
    contexts.set(cardId, value);
  }
  return value;
}

/** Pré-visualização ao vivo de um widget com a moldura de vidro, reduzida para caber em `box`. */
export function WidgetPreview({
  cardId = SAMPLE_CARD_ID,
  widgetType,
  layout,
  config,
  size,
  box,
  appearance = DEFAULT_STYLE,
}: WidgetPreviewProps) {
  const scale = Math.min(box.width / size.width, box.height / size.height, 1);
  return (
    <div
      className="dg-preview"
      aria-hidden="true"
      style={{ width: size.width * scale, height: size.height * scale }}
    >
      <div
        className="dg-preview__surface"
        style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
      >
        <CardContext.Provider value={previewContext(cardId)}>
          <div className="dg-card" {...cardSurfaceProps(appearance)}>
            <div className="dg-card__content">
              <WidgetView widgetType={widgetType} layout={layout} config={config} size={size} />
            </div>
          </div>
        </CardContext.Provider>
      </div>
    </div>
  );
}
