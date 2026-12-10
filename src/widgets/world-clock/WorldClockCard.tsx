import type { CSSProperties } from 'react';
import type { CardProps } from '../types';
import { MoonIcon, SunIcon } from '@ui/icons';
import { useNow } from '@ui/useNow';
import { dayLabel, handAngles, isDaytime, offsetLabel, zonedTime, type ZonedTime } from './logic';
import type { WorldClockConfig } from './manifest';
import './world-clock.css';

interface Entry {
  key: string;
  name: string;
  time: ZonedTime;
  day: boolean;
  local: boolean;
}

function useEntries(config: WorldClockConfig): Entry[] {
  const now = useNow('minute');
  // Lido a cada minuto: acompanha uma troca de fuso no Windows sem reiniciar o app.
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const local: Entry = {
    key: 'local',
    name: config.localName.trim() || 'Local',
    time: zonedTime(now, localZone, localZone, config.hour12),
    day: isDaytime(
      now,
      localZone,
      config.localLatitude !== null && config.localLongitude !== null
        ? { latitude: config.localLatitude, longitude: config.localLongitude }
        : null,
    ),
    local: true,
  };
  return [
    local,
    ...config.places.map((p, i) => ({
      key: `${i}-${p.timeZone}`,
      name: p.name.trim() || p.timeZone,
      time: zonedTime(now, p.timeZone, localZone, config.hour12),
      day: isDaytime(
        now,
        p.timeZone,
        p.latitude !== null && p.longitude !== null
          ? { latitude: p.latitude, longitude: p.longitude }
          : null,
      ),
      local: false,
    })),
  ];
}

function DayNight({ day }: { day: boolean }) {
  return day ? (
    <SunIcon className="wc__daynight is-day" aria-label="Dia" role="img" aria-hidden={false} />
  ) : (
    <MoonIcon className="wc__daynight is-night" aria-label="Noite" role="img" aria-hidden={false} />
  );
}

function Meta({ entry }: { entry: Entry }) {
  if (entry.local) return <span className="wc__meta">horário local</span>;
  const day = dayLabel(entry.time.dayOffset);
  return (
    <span className="wc__meta">
      {offsetLabel(entry.time.offsetMinutes)}
      {day && <span className="wc__day">{day}</span>}
    </span>
  );
}

function Time({ time }: { time: ZonedTime }) {
  return (
    <span className="wc__time">
      {time.hours}
      <span className="wc__colon">:</span>
      {time.minutes}
      {time.period && <span className="wc__period">{time.period}</span>}
    </span>
  );
}

function AnalogFace({ entry }: { entry: Entry }) {
  const a = handAngles(entry.time.hour24, entry.time.minute);
  return (
    <svg
      viewBox="0 0 100 100"
      className={`wc__face${entry.day ? '' : ' is-night'}`}
      role="img"
      aria-label={`${entry.name}: ${entry.time.hours}:${entry.time.minutes}`}
    >
      <circle cx="50" cy="50" r="47" className="wc__dial" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="50"
          y1="7"
          x2="50"
          y2={i % 3 === 0 ? 15 : 11}
          className="wc__tick"
          transform={`rotate(${i * 30} 50 50)`}
        />
      ))}
      <line
        x1="50"
        y1="50"
        x2="50"
        y2="27"
        className="wc__hand wc__hand--hour"
        transform={`rotate(${a.hour} 50 50)`}
      />
      <line
        x1="50"
        y1="50"
        x2="50"
        y2="15"
        className="wc__hand wc__hand--minute"
        transform={`rotate(${a.minute} 50 50)`}
      />
      <circle cx="50" cy="50" r="2.6" className="wc__pin" />
    </svg>
  );
}

export function WorldClockCard({ config, layout }: CardProps<WorldClockConfig>) {
  const entries = useEntries(config);

  if (layout === 'colunas' || layout === 'analogicos') {
    const analog = layout === 'analogicos';
    return (
      <div
        className={`wc wc--cols${analog ? ' wc--analog' : ''}`}
        style={{ '--n': entries.length } as CSSProperties}
      >
        {entries.map((e) => (
          <div className="wc__col" key={e.key}>
            {analog && <AnalogFace entry={e} />}
            <span className="wc__name">
              <DayNight day={e.day} />
              {e.name}
            </span>
            {analog ? <Meta entry={e} /> : <Time time={e.time} />}
            {!analog && <Meta entry={e} />}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="wc wc--list" style={{ '--n': entries.length } as CSSProperties}>
      {entries.map((e) => (
        <div className="wc__row" key={e.key}>
          <DayNight day={e.day} />
          <span className="wc__label">
            <span className="wc__name">{e.name}</span>
            <Meta entry={e} />
          </span>
          <Time time={e.time} />
        </div>
      ))}
    </div>
  );
}
