import { useEffect, useState } from 'react';
import { findTheme } from '@shared/appearance';
import { ticker } from '@ui/useNow';
import { CardEditor } from './CardEditor';
import { Gallery } from './Gallery';
import { GeneralSettings } from './GeneralSettings';
import { Sidebar } from './Sidebar';
import { ThemesPage } from './ThemesPage';
import { useSnapshot } from './useSnapshot';
import type { View } from './view';

const api = window.deskglass;

export function App() {
  const snapshot = useSnapshot();
  const [view, setView] = useState<View>({ kind: 'gallery' });

  useEffect(() => api.on('settings:select-card', (id) => setView({ kind: 'card', id })), []);

  // Pré-visualizações não precisam de relógio com a janela minimizada.
  useEffect(() => {
    const update = () => ticker.setPaused(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  if (!snapshot) return null;

  const card = view.kind === 'card' ? snapshot.cards.find((c) => c.id === view.id) : undefined;
  // Card removido (ou ainda chegando do principal): mostra a galeria.
  const current: View = view.kind === 'card' && !card ? { kind: 'gallery' } : view;

  return (
    <div className="app">
      <Sidebar snapshot={snapshot} view={current} onNavigate={setView} />
      <main className="content">
        {snapshot.readOnly && (
          <p className="banner banner--warn" role="alert">
            Os dados foram gravados por uma versão mais nova do DeskGlass. Para não perder nada,
            nenhuma alteração será salva até você atualizar o app.
          </p>
        )}
        {snapshot.editMode && (
          <div className="banner banner--edit" role="status">
            <span>
              Modo de edição: arraste os cards na área de trabalho e use a alça do canto para
              redimensionar.
            </span>
            <button
              className="btn btn--quiet"
              onClick={() => void api.invoke('ui:set-edit-mode', false)}
            >
              Concluir
            </button>
          </div>
        )}
        {current.kind === 'gallery' && (
          <Gallery
            appearance={findTheme(snapshot.settings.defaultThemeId, snapshot.themes).style}
            onAdded={(id) => setView({ kind: 'card', id })}
          />
        )}
        {current.kind === 'card' && card && (
          <CardEditor key={card.id} card={card} cards={snapshot.cards} themes={snapshot.themes} />
        )}
        {current.kind === 'themes' && <ThemesPage snapshot={snapshot} />}
        {current.kind === 'general' && <GeneralSettings snapshot={snapshot} />}
      </main>
    </div>
  );
}
