import { useState, type DragEvent } from 'react';
import type { PerCardDoc } from '../data';
import { ConfirmButton } from '@ui/ConfirmButton';
import { Toggle } from '@ui/controls';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { pickPath } from '@ui/services';
import type { ConfigPanelProps } from '../types';
import { addTargets, allowDrop, droppedTargets, type DroppedTarget } from './drop';
import { displayLabel, normalizeUrl, type Shortcut, type ShortcutsContent } from './logic';
import type { ShortcutsConfig } from './manifest';
import { ShortcutIcon } from './ShortcutIcon';
import '@ui/panelList.css';
import './shortcuts.css';

const DOMAIN = 'shortcuts';

function Row(props: { item: Shortcut; index: number; count: number; send(op: object): void }) {
  const { item, index, count, send } = props;
  const [name, setName] = useState(item.label);
  const commit = () => {
    if (name.trim() !== item.label) send({ type: 'rename', id: item.id, label: name });
  };
  return (
    <li className="dg-plist__row sc-prow">
      <ShortcutIcon item={item} />
      <div className="dg-plist__text">
        <input
          className="dg-input sc-prow__name"
          aria-label="Nome do atalho"
          placeholder={displayLabel({ ...item, label: '' })}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <span className="dg-plist__notes sc-prow__target">{item.target}</span>
      </div>
      <div className="dg-plist__actions">
        <button
          type="button"
          className="dg-btn"
          aria-label="Mover para cima"
          disabled={index === 0}
          onClick={() => send({ type: 'move', id: item.id, to: index - 1 })}
        >
          ↑
        </button>
        <button
          type="button"
          className="dg-btn"
          aria-label="Mover para baixo"
          disabled={index === count - 1}
          onClick={() => send({ type: 'move', id: item.id, to: index + 1 })}
        >
          ↓
        </button>
        <ConfirmButton
          label="Excluir atalho"
          className="dg-btn"
          onConfirm={() => send({ type: 'remove', id: item.id })}
        >
          Excluir
        </ConfirmButton>
      </div>
    </li>
  );
}

export function ShortcutsConfigPanel({
  cardId,
  config,
  layout,
  onChange,
}: ConfigPanelProps<ShortcutsConfig>) {
  const doc = useWidgetData<PerCardDoc<ShortcutsContent>>(DOMAIN);
  const items = doc?.cards[cardId]?.items ?? [];
  const send = (op: object) => void mutateWidgetData(DOMAIN, { cardId, op });
  const [problem, setProblem] = useState<string | null>(null);
  const addAll = async (targets: DroppedTarget[], label?: string) =>
    setProblem(await addTargets(cardId, targets, label));

  const [url, setUrl] = useState('');
  const [siteName, setSiteName] = useState('');
  const validUrl = normalizeUrl(url);

  const pick = async (kind: 'file' | 'folder') => {
    const path = await pickPath(kind);
    if (path) void addAll([{ kind: 'path', target: path }]);
  };
  const [dragOver, setDragOver] = useState(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void addAll(droppedTargets(e));
  };

  return (
    <>
      {layout === 'grade' && (
        <Toggle
          label="Nome embaixo dos ícones"
          checked={config.showLabels}
          onChange={(showLabels) => onChange({ ...config, showLabels })}
        />
      )}

      <section
        className={`dg-plist sc-plist${dragOver ? ' is-drag' : ''}`}
        aria-label="Atalhos"
        onDragOver={(e) => {
          allowDrop(e);
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
        }}
        onDrop={onDrop}
      >
        <div className="dg-plist__head">
          <h3>Atalhos</h3>
          <div className="dg-pform__buttons">
            <button type="button" className="dg-btn" onClick={() => void pick('file')}>
              Arquivo ou programa…
            </button>
            <button type="button" className="dg-btn" onClick={() => void pick('folder')}>
              Pasta…
            </button>
          </div>
        </div>
        {items.length > 0 && (
          <ul className="dg-plist__items">
            {items.map((item, index) => (
              <Row key={item.id} item={item} index={index} count={items.length} send={send} />
            ))}
          </ul>
        )}
        <p className="dg-panel-hint">
          {items.length === 0 ? 'Nenhum atalho ainda. ' : ''}Arraste arquivos, pastas e programas do
          Explorer, ou links do navegador, para esta lista.
        </p>
      </section>

      {problem && (
        <p className="dg-pform__note is-warn" role="status">
          {problem}
        </p>
      )}

      <form
        className="dg-pform"
        onSubmit={(e) => {
          e.preventDefault();
          if (!validUrl) return;
          void addAll([{ kind: 'url', target: validUrl }], siteName);
          setUrl('');
          setSiteName('');
        }}
      >
        <div className="dg-pform__pair">
          <label className="dg-textfield">
            <span>Site</span>
            <input
              className="dg-input"
              placeholder="exemplo.com.br"
              value={url}
              maxLength={2048}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <label className="dg-textfield">
            <span>Nome (opcional)</span>
            <input
              className="dg-input"
              value={siteName}
              maxLength={60}
              onChange={(e) => setSiteName(e.target.value)}
            />
          </label>
        </div>
        {url.trim() && !validUrl && (
          <p className="dg-pform__note is-warn">
            Endereço inválido: use um site com http ou https.
          </p>
        )}
        <div className="dg-pform__buttons">
          <button type="submit" className="dg-btn dg-btn--primary" disabled={!validUrl}>
            Adicionar site
          </button>
        </div>
        <p className="dg-panel-hint">
          O site abre no seu navegador padrão. O DeskGlass não acessa a internet para isso nem baixa
          o ícone do site.
        </p>
      </form>
    </>
  );
}
