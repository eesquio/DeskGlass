import type { CSSProperties } from 'react';
import type { WeatherData, WeatherEntry } from '@shared/weather';
import { useCardContext } from '@ui/CardContext';
import { openCardSettings, useWeather } from '@ui/services';
import { useNow } from '@ui/useNow';
import type { CardProps } from '../types';
import { MoonPhaseIcon, WeatherIcon } from './icons';
import {
  clockTime,
  dayName,
  describeWeather,
  formatTemp,
  formatWind,
  moonPhase,
  moonPhaseName,
  upcomingDays,
  weatherNotice,
  type TempUnit,
} from './logic';
import type { WeatherConfig, WeatherPlace } from './manifest';
import { sampleWeather } from './sample';
import './weather.css';

interface ViewProps {
  data: WeatherData;
  unit: TempUnit;
  name: string;
  southern: boolean;
  now: Date;
}

function Now({ data, unit, name }: ViewProps) {
  const { current } = data;
  const today = data.days.find((d) => d.date === current.time.slice(0, 10));
  const look = describeWeather(current.weatherCode, current.isDay);
  return (
    <div className="wx-now">
      <span className="wx-now__place">{name}</span>
      <div className="wx-now__main">
        <WeatherIcon kind={look.icon} label={look.label} />
        <span className="wx-now__temp">{formatTemp(current.temperature, unit)}</span>
      </div>
      <span className="wx-now__desc">
        {look.label}
        {today && (
          <span className="wx-now__range">
            <span aria-label="máxima">↑{formatTemp(today.max, unit)}</span>
            <span aria-label="mínima">↓{formatTemp(today.min, unit)}</span>
          </span>
        )}
      </span>
    </div>
  );
}

function Details({ data, unit, southern, now }: ViewProps) {
  const { current } = data;
  const today = upcomingDays(data, now)[0];
  const phase = moonPhase(now);
  const rain = today?.precipitationProbability;
  const items: [string, string][] = [
    ['Sensação', formatTemp(current.apparentTemperature, unit)],
    ['Umidade', `${Math.round(current.humidity)}%`],
    ['Vento', formatWind(current.windSpeed, unit)],
    ['Chuva', rain == null ? '—' : `${rain}%`],
    ['Nascer do sol', clockTime(today?.sunrise ?? null)],
    ['Pôr do sol', clockTime(today?.sunset ?? null)],
  ];
  return (
    <div className="wx-details">
      <dl className="wx-details__grid">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="wx-details__moon">
        <MoonPhaseIcon phase={phase} southern={southern} />
        <span>{moonPhaseName(phase)}</span>
      </div>
    </div>
  );
}

function Forecast({ data, unit, now }: ViewProps) {
  const days = upcomingDays(data, now).slice(0, 5);
  return (
    <ol className="wx-forecast" style={{ '--days': days.length } as CSSProperties}>
      {days.map((d, i) => {
        const look = describeWeather(d.weatherCode, true);
        return (
          <li key={d.date} className="wx-forecast__day">
            <span className="wx-forecast__name">{dayName(d.date, i)}</span>
            <WeatherIcon kind={look.icon} label={look.label} />
            <span className="wx-forecast__max">{formatTemp(d.max, unit)}</span>
            <span className="wx-forecast__min">{formatTemp(d.min, unit)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Empty({ location, entry }: { location: WeatherPlace | null; entry: WeatherEntry | null }) {
  const { cardId, preview } = useCardContext();
  if (!location) {
    return (
      <div className="wx-empty">
        <WeatherIcon kind="sol-nuvem" />
        <p>Escolha a cidade para ver o clima.</p>
        {!preview && (
          <button
            type="button"
            className="wx-empty__btn"
            data-interactive
            onClick={() => openCardSettings(cardId)}
          >
            Escolher cidade
          </button>
        )}
      </div>
    );
  }
  let message = `Buscando o clima de ${location.name}…`;
  if (entry?.error === 'offline') {
    message = `Sem conexão. O clima de ${location.name} aparece quando a internet voltar.`;
  } else if (entry?.error === 'service') {
    message = 'Open-Meteo indisponível no momento. Nova tentativa em alguns minutos.';
  }
  return (
    <div className="wx-empty">
      <WeatherIcon kind="nuvem" />
      <p>{message}</p>
    </div>
  );
}

export function WeatherCard({ config, layout }: CardProps<WeatherConfig>) {
  const { preview } = useCardContext();
  const now = useNow('minute');
  const entry = useWeather(config.location);
  // Na galeria e nas miniaturas de um card sem cidade, dados de exemplo mostram o modelo.
  const sample = preview && !config.location;
  const data = sample ? sampleWeather(now) : (entry?.data ?? null);
  if (!data) return <Empty location={config.location} entry={entry} />;

  const props: ViewProps = {
    data,
    unit: config.unit,
    name: config.location?.name ?? 'Sua cidade',
    southern: (config.location?.latitude ?? -1) < 0,
    now,
  };
  const notice = entry && !sample ? weatherNotice(entry, now) : null;

  return (
    <div className={`wx wx--${layout}`}>
      {layout === 'previsao' ? (
        <>
          <div className="wx-head">
            <span className="wx-now__place">{props.name}</span>
            <span className="wx-head__now">
              <WeatherIcon
                kind={describeWeather(data.current.weatherCode, data.current.isDay).icon}
              />
              {formatTemp(data.current.temperature, config.unit)}
            </span>
          </div>
          <Forecast {...props} />
        </>
      ) : (
        <>
          <Now {...props} />
          {(layout === 'detalhado' || layout === 'completo') && <Details {...props} />}
          {layout === 'completo' && <Forecast {...props} />}
        </>
      )}
      {notice && (
        <p className="wx-notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
