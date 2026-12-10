import { useState } from 'react';
import { TextField, Toggle } from '@ui/controls';
import { PlaceSearch } from '@ui/PlaceSearch';
import type { ConfigPanelProps } from '../types';
import { offsetLabel, searchTimeZones, zoneCityName, zonedTime } from './logic';
import { MAX_PLACES, type WorldClockConfig, type WorldPlace } from './manifest';

const ALL_ZONES: readonly string[] = Intl.supportedValuesOf('timeZone');

function zoneSummary(timeZone: string): string {
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { offsetMinutes } = zonedTime(new Date(), timeZone, local, false);
  return `${timeZone}, ${offsetLabel(offsetMinutes)}`;
}

export function WorldClockConfigPanel({ config, onChange }: ConfigPanelProps<WorldClockConfig>) {
  const [adding, setAdding] = useState(false);
  const [locating, setLocating] = useState(false);
  const hasLocalCity = config.localLatitude !== null && config.localLongitude !== null;

  const setPlaces = (places: WorldPlace[]) => onChange({ ...config, places });
  const add = (place: WorldPlace) => {
    setPlaces([...config.places, place].slice(0, MAX_PLACES));
    setAdding(false);
  };

  return (
    <>
      <Toggle
        label="Formato 12 horas"
        hint="Mostra AM/PM em vez de 0–23 h."
        checked={config.hour12}
        onChange={(hour12) => onChange({ ...config, hour12 })}
      />
      <TextField
        label="Nome do horário local"
        value={config.localName}
        maxLength={30}
        placeholder="Local"
        hint="O fuso horário local é o do Windows."
        onChange={(localName) => onChange({ ...config, localName })}
      />
      <div className="wc-places">
        <span className="wc-places__title">Dia e noite no horário local</span>
        <p className="wc-places__empty">
          {hasLocalCity
            ? 'Usa o nascer e o pôr do sol da cidade escolhida.'
            : 'Sem cidade, considera dia das 6h às 18h. Escolha sua cidade para usar o nascer e o pôr do sol de verdade.'}
        </p>
        {locating ? (
          <PlaceSearch
            label="Buscar sua cidade"
            onCancel={() => setLocating(false)}
            onPick={(p) => {
              onChange({
                ...config,
                localName:
                  config.localName.trim() && config.localName !== 'Local'
                    ? config.localName
                    : p.name.slice(0, 30),
                localLatitude: p.latitude,
                localLongitude: p.longitude,
              });
              setLocating(false);
            }}
          />
        ) : (
          <span className="wc-place">
            <button type="button" className="dg-btn" onClick={() => setLocating(true)}>
              {hasLocalCity ? 'Trocar cidade' : 'Escolher cidade'}
            </button>
            {hasLocalCity && (
              <button
                type="button"
                className="dg-btn dg-btn--quiet"
                onClick={() => onChange({ ...config, localLatitude: null, localLongitude: null })}
              >
                Usar 6h às 18h
              </button>
            )}
          </span>
        )}
      </div>
      <div className="wc-places">
        <span className="wc-places__title">Outras cidades, até {MAX_PLACES}</span>
        {config.places.map((place, i) => (
          <div className="wc-place" key={i}>
            <input
              className="dg-input"
              aria-label={`Nome da cidade ${i + 1}`}
              value={place.name}
              maxLength={30}
              spellCheck={false}
              onChange={(e) =>
                setPlaces(
                  config.places.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)),
                )
              }
            />
            <small className="wc-place__zone">{zoneSummary(place.timeZone)}</small>
            <button
              type="button"
              className="dg-btn dg-btn--quiet"
              onClick={() => setPlaces(config.places.filter((_, j) => j !== i))}
            >
              Remover
            </button>
          </div>
        ))}
        {config.places.length === 0 && !adding && (
          <p className="wc-places__empty">Só o horário local aparece no card.</p>
        )}
        {config.places.length < MAX_PLACES &&
          (adding ? (
            <PlaceSearch
              label="Buscar cidade"
              onCancel={() => setAdding(false)}
              onPick={(p) =>
                add({
                  name: p.name.slice(0, 30),
                  timeZone: p.timeZone,
                  latitude: p.latitude,
                  longitude: p.longitude,
                })
              }
              offlineOptions={(q) =>
                searchTimeZones(q, ALL_ZONES).map((zone) => ({
                  key: zone,
                  label: zoneCityName(zone),
                  detail: zone,
                  pick: () =>
                    add({
                      name: zoneCityName(zone).slice(0, 30),
                      timeZone: zone,
                      latitude: null,
                      longitude: null,
                    }),
                }))
              }
            />
          ) : (
            <button type="button" className="dg-btn" onClick={() => setAdding(true)}>
              Adicionar cidade
            </button>
          ))}
      </div>
    </>
  );
}
