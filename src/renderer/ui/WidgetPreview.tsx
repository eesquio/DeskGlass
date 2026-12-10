import type { Size } from '@shared/types';
import { CardContext } from './CardContext';
import { WidgetView } from './WidgetView';

interface WidgetPreviewProps {
  widgetType: string;
  layout: string;
  config: unknown;
  /** Tamanho real do card (o widget é desenhado nele e reduzido para caber). */
  size: Size;
  /** Espaço disponível para a miniatura. */
  box: Size;
}

const previewContext = {
  win: window,
  doc: document,
  cardId: 'pre-visualizacao',
  preview: true,
};

/** Pré-visualização ao vivo de um widget com a moldura de vidro, reduzida para caber em `box`. */
export function WidgetPreview({ widgetType, layout, config, size, box }: WidgetPreviewProps) {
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
        <CardContext.Provider value={previewContext}>
          <div className="dg-card dg-theme-vidro-fosco">
            <div className="dg-card__content">
              <WidgetView widgetType={widgetType} layout={layout} config={config} size={size} />
            </div>
          </div>
        </CardContext.Provider>
      </div>
    </div>
  );
}
