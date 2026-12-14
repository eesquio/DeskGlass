import { useEffect, useState, type CSSProperties, type DragEvent } from 'react';
import type { PerCardDoc } from '../data';
import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { useWidgetData } from '@ui/data';
import { PlusIcon } from '@ui/icons';
import { openCardSettings, openShortcut, shortcutsExist } from '@ui/services';
import type { CardProps } from '../types';
import { addTargets, allowDrop, droppedTargets } from './drop';
import { displayLabel, type Shortcut, type ShortcutsContent } from './logic';
import type { ShortcutsConfig } from './manifest';
import { ShortcutIcon } from './ShortcutIcon';
import { fitBar, fitGrid } from './sizing';
import '@ui/cardControls.css';
import './shortcuts.css';

const DOMAIN = 'shortcuts';
const NOTICE_MS = 4000;

/** Exemplo para a galeria: itens que existem em qualquer Windows. */
const SAMPLE: Shortcut[] = [
  { id: '1', kind: 'path', target: 'C:\\Users', label: 'Usuários' },
  { id: '2', kind: 'path', target: 'C:\\Windows\\System32\\notepad.exe', label: 'Bloco de Notas' },
  { id: '3', kind: 'path', target: 'C:\\Windows\\System32\\calc.exe', label: 'Calculadora' },
  { id: '4', kind: 'url', target: 'https://www.gov.br/', label: '' },
];

export function ShortcutsCard({ config, layout, size }: CardProps<ShortcutsConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<ShortcutsContent>>(DOMAIN);
  const stored = doc?.cards[cardId]?.items;
  const items = stored ?? (preview ? SAMPLE : []);
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());

  // Alvos que sumiram aparecem apagados (rechecados quando a lista muda).
  const pathKey = items
    .filter((i) => i.kind === 'path')
    .map((i) => i.target)
    .join('\n');
  useEffect(() => {
    const paths = pathKey ? pathKey.split('\n') : [];
    if (!paths.length) return;
    let alive = true;
    void shortcutsExist(paths).then((found) => {
      if (alive) setMissing(new Set(paths.filter((_, i) => !found[i])));
    });
    return () => {
      alive = false;
    };
  }, [pathKey]);

  const open = async (item: Shortcut) => {
    const result = await openShortcut(cardId, item.id);
    setMissing((prev) => {
      const next = new Set(prev);
      if (result.ok) next.delete(item.target);
      else if (result.reason === 'not-found') next.add(item.target);
      return next;
    });
  };

  const labels = layout === 'lista' || (layout === 'grade' && config.showLabels);

  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Soltar direto no card, dentro ou fora do modo de edição (ver CardManager.probeDrop).
  const dropzone = preview
    ? {}
    : {
        'data-dropzone': '',
        onDragOver: (e: DragEvent) => {
          allowDrop(e);
          setDragOver(true);
        },
        onDragLeave: (e: DragEvent) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
        },
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          setDragOver(false);
          void addTargets(cardId, droppedTargets(e)).then(setNotice);
        },
      };

  const fit =
    layout === 'barra'
      ? fitBar(size, items.length)
      : layout === 'grade'
        ? fitGrid(size, items.length, labels)
        : null;
  const style =
    fit && ({ '--sc-icon': `${fit.icon}px`, '--sc-columns': fit.columns } as CSSProperties);

  return (
    <div
      className={`sc sc--${layout}${dragOver ? ' is-drop' : ''}${fit?.scroll === false ? ' is-fit' : ''}`}
      {...(style && { style })}
      {...dropzone}
    >
      {notice && (
        <p className="sc__notice" role="status">
          {notice}
        </p>
      )}
      {items.length === 0 ? (
        <div className="sc__empty">
          <p>Solte aqui atalhos, arquivos, pastas ou links.</p>
          <CardButton
            label="Adicionar atalho"
            readOnly={preview}
            onClick={() => openCardSettings(cardId)}
          >
            <PlusIcon />
          </CardButton>
        </div>
      ) : (
        <ul className="sc__items">
          {items.map((item) => {
            const name = displayLabel(item);
            const gone = missing.has(item.target);
            const title = gone ? `Não encontrado: ${item.target}` : `${name}\n${item.target}`;
            return (
              <li key={item.id}>
                {preview ? (
                  <span className="sc-item">
                    <ShortcutIcon item={item} />
                    {labels && <span className="sc-item__label">{name}</span>}
                  </span>
                ) : (
                  <button
                    type="button"
                    data-interactive
                    className={`sc-item${gone ? ' is-missing' : ''}`}
                    title={title}
                    aria-label={gone ? `${name} (não encontrado)` : name}
                    onClick={() => void open(item)}
                  >
                    <ShortcutIcon item={item} missing={gone} />
                    {labels && <span className="sc-item__label">{name}</span>}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
