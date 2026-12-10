import type { CardProps } from '../types';
import { useNow } from '@ui/useNow';
import { analogAngles, formatClock, type ClockParts } from './logic';
import type { ClockConfig } from './manifest';
import './clock.css';

function Digital({ parts, variant }: { parts: ClockParts; variant: 'digital' | 'minimalista' }) {
  return (
    <div className={`clock clock--${variant}`}>
      <span className="clock__time">
        {parts.hours}
        <span className="clock__colon">:</span>
        {parts.minutes}
      </span>
      {(parts.seconds || parts.period) && (
        <span className="clock__side">
          {parts.period && <span className="clock__period">{parts.period}</span>}
          {parts.seconds && <span className="clock__seconds">{parts.seconds}</span>}
        </span>
      )}
    </div>
  );
}

const TICKS = Array.from({ length: 60 }, (_, i) => i);

function Analog({ now, seconds }: { now: Date; seconds: boolean }) {
  const a = analogAngles(now);
  return (
    <div className="clock clock--analog">
      <svg viewBox="0 0 200 200" className="clock__face" role="img" aria-label="Relógio analógico">
        <circle cx="100" cy="100" r="96" className="clock__dial" />
        {TICKS.map((i) => (
          <line
            key={i}
            x1="100"
            y1={i % 5 === 0 ? 10 : 12}
            x2="100"
            y2={i % 5 === 0 ? 24 : 17}
            className={i % 5 === 0 ? 'clock__tick clock__tick--major' : 'clock__tick'}
            transform={`rotate(${i * 6} 100 100)`}
          />
        ))}
        <line
          x1="100"
          y1="112"
          x2="100"
          y2="54"
          className="clock__hand clock__hand--hour"
          transform={`rotate(${a.hour} 100 100)`}
        />
        <line
          x1="100"
          y1="116"
          x2="100"
          y2="30"
          className="clock__hand clock__hand--minute"
          transform={`rotate(${a.minute} 100 100)`}
        />
        {seconds && (
          <line
            x1="100"
            y1="122"
            x2="100"
            y2="22"
            className="clock__hand clock__hand--second"
            transform={`rotate(${a.second} 100 100)`}
          />
        )}
        <circle cx="100" cy="100" r="4.5" className="clock__pin" />
      </svg>
    </div>
  );
}

/** Um grupo de dígitos que "vira" quando o valor muda (remonta com nova key → animação CSS). */
function FlipGroup({ value }: { value: string }) {
  return (
    <span className="flip__group">
      <span key={value} className="flip__card">
        {value}
      </span>
    </span>
  );
}

function Flip({ parts }: { parts: ClockParts }) {
  return (
    <div className="clock clock--flip">
      <FlipGroup value={parts.hours.padStart(2, '0')} />
      <span className="flip__sep">:</span>
      <FlipGroup value={parts.minutes} />
      {parts.seconds && (
        <>
          <span className="flip__sep">:</span>
          <FlipGroup value={parts.seconds} />
        </>
      )}
      {parts.period && <span className="flip__period">{parts.period}</span>}
    </div>
  );
}

export function ClockCard({ config, layout }: CardProps<ClockConfig>) {
  const now = useNow(config.seconds ? 'second' : 'minute');
  const parts = formatClock(now, config);
  switch (layout) {
    case 'analogico':
      return <Analog now={now} seconds={config.seconds} />;
    case 'minimalista':
      return <Digital parts={parts} variant="minimalista" />;
    case 'flip':
      return <Flip parts={parts} />;
    default:
      return <Digital parts={parts} variant="digital" />;
  }
}
