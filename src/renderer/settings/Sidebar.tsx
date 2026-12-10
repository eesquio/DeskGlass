import { cardDisplayNames } from '@shared/cards';
import { formatAccelerator } from '@shared/accelerator';
import type { AppSnapshot } from '@shared/ipc';
import { getWidget } from '@widgets/registry';
import iconUrl from '../../../resources/icon.png';
import type { View } from './view';

const api = window.deskglass;

interface SidebarProps {
  snapshot: AppSnapshot;
  view: View;
  onNavigate(view: View): void;
}

export function Sidebar({ snapshot, view, onNavigate }: SidebarProps) {
  const names = cardDisplayNames(snapshot.cards, (t) => getWidget(t)?.name ?? t);
  return (
    <nav className="side" aria-label="Seções">
      <div className="side__brand">
        <img src={iconUrl} alt="" width={22} height={22} />
        <span>DeskGlass</span>
      </div>

      <button
        className="side__item"
        aria-current={view.kind === 'gallery' ? 'page' : undefined}
        onClick={() => onNavigate({ kind: 'gallery' })}
      >
        Adicionar widget
      </button>
      <button
        className="side__item"
        aria-current={view.kind === 'themes' ? 'page' : undefined}
        onClick={() => onNavigate({ kind: 'themes' })}
      >
        Temas
      </button>
      <button
        className="side__item"
        aria-current={view.kind === 'general' ? 'page' : undefined}
        onClick={() => onNavigate({ kind: 'general' })}
      >
        Geral
      </button>

      <div className="side__group">
        <h2 className="side__heading">
          Seus cards <span className="side__count">{snapshot.cards.length}</span>
        </h2>
        {snapshot.cards.length === 0 ? (
          <p className="side__empty">Nenhum card ainda. Adicione um widget para começar.</p>
        ) : (
          <ul className="side__cards">
            {snapshot.cards.map((card) => {
              const widget = getWidget(card.widgetType);
              const layout = widget?.layouts.find((l) => l.id === card.layout)?.name;
              return (
                <li key={card.id}>
                  <button
                    className="side__card"
                    aria-current={view.kind === 'card' && view.id === card.id ? 'page' : undefined}
                    onClick={() => onNavigate({ kind: 'card', id: card.id })}
                  >
                    <span className="side__card-icon" aria-hidden="true">
                      {widget?.icon ?? '▫'}
                    </span>
                    <span className="side__card-text">
                      <span>{names.get(card.id)}</span>
                      {layout && <small>{layout}</small>}
                    </span>
                    {card.locked && <span className="side__lock">travado</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="side__footer">
        <button
          className="edit-switch"
          aria-pressed={snapshot.editMode}
          onClick={() => void api.invoke('ui:set-edit-mode', !snapshot.editMode)}
        >
          <span className="edit-switch__label">
            {snapshot.editMode ? 'Concluir edição' : 'Modo de edição'}
          </span>
          <kbd>{formatAccelerator(snapshot.settings.editShortcut)}</kbd>
        </button>
      </div>
    </nav>
  );
}
