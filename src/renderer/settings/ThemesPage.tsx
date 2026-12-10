import { useState } from 'react';
import { BUILTIN_THEMES, allThemes, type ThemeDef } from '@shared/appearance';
import type { AppSnapshot } from '@shared/ipc';
import { getWidget } from '@widgets/registry';
import { WidgetPreview } from '@ui/WidgetPreview';

const api = window.deskglass;
const PREVIEW_BOX = { width: 220, height: 110 };
const SAMPLE_WIDGET = 'clock';

function usage(count: number): string {
  if (count === 0) return 'Nenhum card usa';
  return count === 1 ? 'Usado por 1 card' : `Usado por ${count} cards`;
}

function ThemeTile({ theme, snapshot }: { theme: ThemeDef; snapshot: AppSnapshot }) {
  const [name, setName] = useState<string | null>(null);
  const sample = getWidget(SAMPLE_WIDGET);
  const count = snapshot.cards.filter((c) => c.appearance.themeId === theme.id).length;
  const isDefault = snapshot.settings.defaultThemeId === theme.id;

  const rename = (value: string) => {
    if (value.trim() && value.trim() !== theme.name) {
      void api.invoke('themes:rename', theme.id, value.trim());
    }
    setName(null);
  };

  return (
    <article className="theme">
      <div className="theme__preview">
        {sample && (
          <WidgetPreview
            widgetType={sample.id}
            layout={sample.defaultLayout}
            config={sample.defaultConfig}
            size={sample.size.default}
            box={PREVIEW_BOX}
            appearance={theme.style}
          />
        )}
      </div>
      <div className="theme__body">
        {name === null ? (
          <h3 className="theme__name">{theme.name}</h3>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(name);
            }}
          >
            <input
              className="input"
              aria-label="Novo nome do tema"
              value={name}
              maxLength={40}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onBlur={() => rename(name)}
              onKeyDown={(e) => e.key === 'Escape' && setName(null)}
            />
          </form>
        )}
        <p className="theme__meta">
          {usage(count)}
          {isDefault && <span className="theme__tag">Padrão dos cards novos</span>}
        </p>
        <div className="theme__actions">
          <button
            className="btn btn--small"
            onClick={() => void api.invoke('themes:apply-all', theme.id)}
          >
            Usar em todos os cards
          </button>
          {!theme.builtin && (
            <>
              <button className="btn btn--small btn--quiet" onClick={() => setName(theme.name)}>
                Renomear
              </button>
              <button
                className="btn btn--small btn--quiet btn--danger"
                onClick={() => void api.invoke('themes:remove', theme.id)}
              >
                Apagar
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function ThemesPage({ snapshot }: { snapshot: AppSnapshot }) {
  const custom = allThemes(snapshot.themes).filter((t) => !t.builtin);
  return (
    <section className="page">
      <header className="page__head">
        <h1>Temas</h1>
        <p>
          Um tema reúne cor, transparência, desfoque, borda, sombra e fonte. Cada card usa um tema e
          pode ajustar o que quiser por cima dele, na página do próprio card.
        </p>
      </header>

      <h2 className="page__section">Prontos</h2>
      <div className="themes">
        {BUILTIN_THEMES.map((t) => (
          <ThemeTile key={t.id} theme={t} snapshot={snapshot} />
        ))}
      </div>

      <h2 className="page__section">Seus temas</h2>
      {custom.length === 0 ? (
        <p className="page__text">
          Para criar um tema, ajuste a aparência de um card e use “Salvar como tema”.
        </p>
      ) : (
        <div className="themes">
          {custom.map((t) => (
            <ThemeTile key={t.id} theme={t} snapshot={snapshot} />
          ))}
        </div>
      )}
    </section>
  );
}
