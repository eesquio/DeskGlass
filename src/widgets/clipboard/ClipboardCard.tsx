import { useEffect, useState } from 'react';
import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { ConfirmButton } from '@ui/ConfirmButton';
import { copyText, mutateWidgetData, useWidgetData } from '@ui/data';
import { PauseIcon, PinIcon, PlayIcon, TrashIcon } from '@ui/icons';
import { useNow } from '@ui/useNow';
import type { CardProps } from '../types';
import {
  DEFAULT_SETTINGS,
  ageLabel,
  searchItems,
  type ClipboardDoc,
  type ClipboardItem,
} from './logic';
import type { ClipboardConfig } from './manifest';
import '@ui/cardControls.css';
import './clipboard.css';

const DOMAIN = 'clipboard';
const COPIED_MS = 1200;

/** Exemplo para a galeria (a prévia nunca mostra o histórico real). */
function sample(now: number): ClipboardDoc {
  const item = (id: string, text: string, minutes: number, pinned = false): ClipboardItem => ({
    id,
    text,
    at: now - minutes * 60_000,
    pinned,
  });
  return {
    schemaVersion: 1,
    settings: DEFAULT_SETTINGS,
    items: [
      item('1', 'Rua das Acácias, 120 — apto 42', 3),
      item('2', 'https://exemplo.com.br/relatorio-mensal', 18),
      item('3', 'Reunião de equipe às 15h na sala 3', 95),
      item('4', 'Pix: chave@exemplo.com', 60 * 30, true),
    ],
  };
}

export function ClipboardCard({ config, layout }: CardProps<ClipboardConfig>) {
  const { preview } = useCardContext();
  const live = useWidgetData<ClipboardDoc>(DOMAIN);
  const now = useNow('minute').getTime();
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedId) return;
    const timer = setTimeout(() => setCopiedId(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedId]);

  const doc = preview ? sample(now) : live;
  if (!doc) return <div className="cb" />;

  const paused = doc.settings.paused;
  const items = searchItems(doc.items, query);
  const mutate = (op: unknown) => void mutateWidgetData(DOMAIN, op);
  const copy = async (item: ClipboardItem) => {
    await copyText(item.text);
    setCopiedId(item.id);
  };

  return (
    <div className={`cb cb--${layout}`}>
      <div className="cb__head">
        {config.showSearch &&
          (preview ? (
            <span className="cb__search is-placeholder">Buscar</span>
          ) : (
            <input
              data-interactive
              className="cb__search"
              type="search"
              placeholder="Buscar"
              aria-label="Buscar no histórico"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
            />
          ))}
        <CardButton
          label={paused ? 'Retomar a captura' : 'Pausar a captura'}
          readOnly={preview}
          className={`dg-cbtn${paused ? ' is-active' : ''}`}
          onClick={() => mutate({ type: 'settings', paused: !paused })}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </CardButton>
      </div>

      {paused && (
        <div className="cb__paused">Captura pausada: o que você copiar não fica aqui.</div>
      )}

      <ul className="cb__items">
        {items.map((item) => (
          <li key={item.id} className={`cb-item${item.pinned ? ' is-pinned' : ''}`}>
            {preview ? (
              <span className="cb-item__text">{item.text}</span>
            ) : (
              <button
                type="button"
                data-interactive
                className="cb-item__text"
                title="Copiar de novo"
                onClick={() => void copy(item)}
              >
                {item.text}
              </button>
            )}
            <div className="cb-item__side">
              <span className="cb-item__age">
                {copiedId === item.id ? 'Copiado' : ageLabel(item.at, now)}
              </span>
              <CardButton
                label={item.pinned ? 'Desafixar' : 'Fixar'}
                readOnly={preview}
                className={`dg-cbtn cb-item__pin${item.pinned ? ' is-active' : ''}`}
                onClick={() => mutate({ type: 'pin', id: item.id, pinned: !item.pinned })}
              >
                <PinIcon />
              </CardButton>
              {!preview && (
                <ConfirmButton
                  label="Excluir do histórico"
                  className="dg-cbtn cb-item__remove"
                  onConfirm={() => mutate({ type: 'remove', id: item.id })}
                >
                  <TrashIcon />
                </ConfirmButton>
              )}
            </div>
          </li>
        ))}
      </ul>

      {doc.items.length === 0 && (
        <div className="cb__empty">
          <p>Copie um texto e ele aparece aqui. Clique num item para copiar de novo.</p>
          <p className="cb__note">
            Senhas copiadas de textos comuns também ficam guardadas neste computador. Pause a
            captura antes de copiar algo sensível.
          </p>
        </div>
      )}
      {doc.items.length > 0 && items.length === 0 && (
        <div className="cb__empty">Nada encontrado para “{query}”.</div>
      )}
    </div>
  );
}
