import { resolveAppearance, type CustomTheme } from '@shared/appearance';
import { cardDisplayNames, currentCardSize, type CardPatch } from '@shared/cards';
import type { CardInstance } from '@shared/config';
import { resolveWidgetConfig } from '@widgets/config';
import { getWidget } from '@widgets/registry';
import { CloseIcon, LockIcon, UnlockIcon } from '@ui/icons';
import { WidgetPreview } from '@ui/WidgetPreview';
import { AppearanceEditor, useOverridesDraft } from './AppearanceEditor';

const api = window.deskglass;
const MAIN_BOX = { width: 600, height: 230 };
const MODEL_BOX = { width: 136, height: 80 };

interface CardEditorProps {
  card: CardInstance;
  cards: readonly CardInstance[];
  themes: readonly CustomTheme[];
}

export function CardEditor({ card, cards, themes }: CardEditorProps) {
  const widget = getWidget(card.widgetType);
  const overrides = useOverridesDraft(card);
  if (!widget) {
    return (
      <section className="page">
        <header className="page__head">
          <h1>Widget indisponível</h1>
          <p>
            Este card usa o widget “{card.widgetType}”, que não existe nesta versão. Ele fica
            guardado sem aparecer na área de trabalho.
          </p>
        </header>
      </section>
    );
  }

  const name = cardDisplayNames(cards, (t) => getWidget(t)?.name ?? t).get(card.id);
  const config = resolveWidgetConfig(widget, card.config);
  const size = currentCardSize(card, widget.size.default);
  const update = (patch: CardPatch) => void api.invoke('cards:update', card.id, patch);
  const ConfigPanel = widget.ConfigPanel;
  const style = resolveAppearance(
    { themeId: card.appearance.themeId, overrides: overrides.draft },
    themes,
  );

  return (
    <section className="page">
      <header className="page__head page__head--row">
        <div>
          <h1>{name}</h1>
          <p>{widget.description}</p>
        </div>
        <div className="page__actions">
          <button
            className="btn"
            aria-pressed={card.locked}
            onClick={() => update({ locked: !card.locked })}
          >
            {card.locked ? <LockIcon /> : <UnlockIcon />}
            {card.locked ? 'Destravar posição' : 'Travar posição'}
          </button>
          <button
            className="btn btn--danger"
            onClick={() => void api.invoke('cards:remove', card.id)}
          >
            <CloseIcon />
            Remover card
          </button>
        </div>
      </header>

      <div className="stage stage--editor">
        <WidgetPreview
          cardId={card.id}
          widgetType={card.widgetType}
          layout={card.layout}
          config={config}
          size={size}
          box={MAIN_BOX}
          appearance={style}
        />
      </div>

      <h2 className="page__section">Modelo</h2>
      <div className="models" role="radiogroup" aria-label="Modelo">
        {widget.layouts.map((layout) => {
          const selected = layout.id === card.layout;
          return (
            <button
              key={layout.id}
              role="radio"
              aria-checked={selected}
              className="model"
              onClick={() => !selected && update({ layout: layout.id })}
            >
              <span className="model__stage">
                <WidgetPreview
                  cardId={card.id}
                  widgetType={card.widgetType}
                  layout={layout.id}
                  config={config}
                  size={layout.size ?? widget.size.default}
                  box={MODEL_BOX}
                  appearance={style}
                />
              </span>
              <span className="model__name">{layout.name}</span>
            </button>
          );
        })}
      </div>
      {card.locked && (
        <p className="page__note">Card travado: trocar de modelo mantém o tamanho atual.</p>
      )}

      <h2 className="page__section">Opções</h2>
      <div className="options">
        {ConfigPanel ? (
          <ConfigPanel
            cardId={card.id}
            config={config}
            layout={card.layout}
            onChange={(next) => update({ config: next as Record<string, unknown> })}
          />
        ) : (
          <p className="page__note">Este widget não tem opções.</p>
        )}
      </div>

      <AppearanceEditor
        card={card}
        themes={themes}
        config={config}
        size={size}
        overrides={overrides}
      />
    </section>
  );
}
