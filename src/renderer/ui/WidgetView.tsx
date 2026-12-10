import { Component, type ReactNode } from 'react';
import type { Size } from '@shared/types';
import { resolveLayout, resolveWidgetConfig } from '@widgets/config';
import { getWidget } from '@widgets/registry';

class WidgetErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error('Erro no widget', error);
  }

  override render() {
    if (this.state.failed) {
      return <div className="dg-widget-error">Este widget encontrou um erro.</div>;
    }
    return this.props.children;
  }
}

interface WidgetViewProps {
  widgetType: string;
  layout: string;
  config: unknown;
  size: Size;
}

/** Desenha o widget de um card (no card ou na pré-visualização), com padrões e proteção a erros. */
export function WidgetView({ widgetType, layout, config, size }: WidgetViewProps) {
  const widget = getWidget(widgetType);
  if (!widget) {
    return <div className="dg-widget-error">Widget “{widgetType}” não está disponível.</div>;
  }
  const Card = widget.Card;
  return (
    <WidgetErrorBoundary>
      <Card
        layout={resolveLayout(widget, layout)}
        config={resolveWidgetConfig(widget, config)}
        size={size}
      />
    </WidgetErrorBoundary>
  );
}
