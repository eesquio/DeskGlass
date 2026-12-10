import { widgets } from '@widgets/registry';
import { WidgetPreview } from '@ui/WidgetPreview';

const api = window.deskglass;
const PREVIEW_BOX = { width: 250, height: 140 };

export function Gallery({ onAdded }: { onAdded(id: string): void }) {
  const add = async (widgetType: string) => onAdded(await api.invoke('cards:add', widgetType));

  return (
    <section className="page">
      <header className="page__head">
        <h1>Adicionar widget</h1>
        <p>
          O card aparece no monitor onde está o cursor, já no modo de edição para você arrastá-lo
          até o lugar certo.
        </p>
      </header>
      <div className="stage stage--gallery">
        {widgets.map((w) => {
          const layout = w.layouts.find((l) => l.id === w.defaultLayout);
          return (
            <article className="tile" key={w.id}>
              <div className="tile__preview">
                <WidgetPreview
                  widgetType={w.id}
                  layout={w.defaultLayout}
                  config={w.defaultConfig}
                  size={layout?.size ?? w.size.default}
                  box={PREVIEW_BOX}
                />
              </div>
              <div className="tile__text">
                <h2>{w.name}</h2>
                <p>{w.description}</p>
              </div>
              <button className="btn btn--glass" onClick={() => void add(w.id)}>
                Adicionar {w.name}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
