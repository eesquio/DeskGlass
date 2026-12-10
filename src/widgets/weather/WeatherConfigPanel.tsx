import { useState } from 'react';
import { describePlace } from '@shared/places';
import { Segmented } from '@ui/controls';
import { PlaceSearch } from '@ui/PlaceSearch';
import { useWeather } from '@ui/services';
import { useNow } from '@ui/useNow';
import type { ConfigPanelProps } from '../types';
import { weatherNotice } from './logic';
import type { WeatherConfig } from './manifest';

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function WeatherConfigPanel({ config, onChange }: ConfigPanelProps<WeatherConfig>) {
  const [searching, setSearching] = useState(false);
  const entry = useWeather(config.location);
  const now = useNow('minute');
  const { location } = config;

  let status: string | null = null;
  if (location && entry) {
    status =
      weatherNotice(entry, now) ??
      (entry.fetchedAt !== null
        ? `Atualizado às ${time.format(entry.fetchedAt)}. Nova atualização a cada 30 minutos.`
        : entry.loading
          ? 'Buscando o clima…'
          : null);
  }

  return (
    <>
      <div className="wx-panel">
        <span className="wx-panel__title">Cidade</span>
        {location && !searching && (
          <p className="wx-panel__place">
            <strong>{location.name}</strong>
            <small>{location.detail}</small>
          </p>
        )}
        {!location && !searching && (
          <p className="wx-panel__hint">Nenhuma cidade escolhida: o card pede uma.</p>
        )}
        {searching ? (
          <PlaceSearch
            label="Buscar cidade"
            onCancel={() => setSearching(false)}
            onPick={(p) => {
              onChange({
                ...config,
                location: {
                  name: p.name.slice(0, 40),
                  detail: describePlace(p).slice(0, 120),
                  latitude: p.latitude,
                  longitude: p.longitude,
                },
              });
              setSearching(false);
            }}
          />
        ) : (
          <button type="button" className="dg-btn" onClick={() => setSearching(true)}>
            {location ? 'Trocar cidade' : 'Escolher cidade'}
          </button>
        )}
        {status && <p className="wx-panel__hint">{status}</p>}
        <p className="wx-panel__hint">
          O nome buscado e as coordenadas da cidade vão só para o Open-Meteo.
        </p>
      </div>
      <Segmented
        label="Unidade"
        value={config.unit}
        options={[
          { value: 'c', label: '°C' },
          { value: 'f', label: '°F' },
        ]}
        onChange={(unit) => onChange({ ...config, unit })}
      />
    </>
  );
}
