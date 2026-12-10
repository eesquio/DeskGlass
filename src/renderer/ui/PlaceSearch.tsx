import { useEffect, useRef, useState } from 'react';
import { describePlace, type PlaceResult } from '@shared/places';
import { SearchIcon } from './icons';
import { searchPlaces } from './services';

export interface OfflineOption {
  key: string;
  label: string;
  detail?: string;
  pick(): void;
}

interface PlaceSearchProps {
  label: string;
  onPick(place: PlaceResult): void;
  onCancel?(): void;
  /** Alternativas quando não há conexão (ex.: fusos horários pelo nome). */
  offlineOptions?(query: string): OfflineOption[];
}

type Status = 'idle' | 'loading' | 'done' | 'offline';

/** Busca de cidades pelo nome, com resultados do geocoding do Open-Meteo. */
export function PlaceSearch({ label, onPick, onCancel, offlineOptions }: PlaceSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const request = useRef(0);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    const q = value.trim();
    const id = ++request.current;
    if (q.length < 2) {
      setResults([]);
      setStatus('idle');
      return;
    }
    setStatus('loading');
    timer.current = setTimeout(() => {
      searchPlaces(q).then(
        (found) => {
          if (id !== request.current) return;
          setResults(found);
          setStatus('done');
        },
        () => {
          if (id !== request.current) return;
          setResults([]);
          setStatus('offline');
        },
      );
    }, 350);
  };

  const fallback = status === 'offline' && offlineOptions ? offlineOptions(query) : [];

  return (
    <div className="dg-search">
      <div className="dg-search__box">
        <SearchIcon />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          value={query}
          autoFocus
          spellCheck={false}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onCancel?.();
            if (e.key === 'Enter' && results[0]) onPick(results[0]);
          }}
        />
        {onCancel && (
          <button type="button" className="dg-btn dg-btn--quiet" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
      {status === 'loading' && <p className="dg-search__msg">Buscando…</p>}
      {status === 'done' && results.length === 0 && (
        <p className="dg-search__msg">Nenhuma cidade encontrada com esse nome.</p>
      )}
      {status === 'offline' && (
        <p className="dg-search__msg is-warn">
          Sem conexão com o serviço de busca de cidades.
          {offlineOptions
            ? ' Você pode escolher pelo nome do fuso horário:'
            : ' Tente de novo mais tarde.'}
        </p>
      )}
      {(results.length > 0 || fallback.length > 0) && (
        <ul className="dg-search__results">
          {results.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button type="button" className="dg-search__item" onClick={() => onPick(place)}>
                <span>{describePlace(place)}</span>
                <small>{place.timeZone}</small>
              </button>
            </li>
          ))}
          {fallback.map((option) => (
            <li key={option.key}>
              <button type="button" className="dg-search__item" onClick={option.pick}>
                <span>{option.label}</span>
                {option.detail && <small>{option.detail}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
