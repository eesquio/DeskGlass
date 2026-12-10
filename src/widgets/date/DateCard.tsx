import type { CSSProperties } from 'react';
import { useNow } from '@ui/useNow';
import type { CardProps } from '../types';
import { buildMonthGrid, capitalize, formatDateText, isoWeekNumber, MONTHS } from './logic';
import type { DateConfig } from './manifest';
import './date.css';

function Calendar({ now, config }: { now: Date; config: DateConfig }) {
  const grid = buildMonthGrid(now.getFullYear(), now.getMonth(), {
    weekStartsOn: config.weekStartsOn,
    today: now,
  });
  const cols = config.showWeekNumber ? 8 : 7;
  return (
    <div
      className={config.showWeekNumber ? 'date-cal date-cal--wk' : 'date-cal'}
      style={{ '--rows': grid.weeks.length + 2, '--cols': cols } as CSSProperties}
    >
      <div className="date-cal__header">
        <span className="date-cal__month">{capitalize(MONTHS[grid.month]!)}</span>
        <span className="date-cal__year">{grid.year}</span>
      </div>
      <div className="date-cal__grid">
        {config.showWeekNumber && <span className="date-cal__label date-cal__wk">sem</span>}
        {grid.weekdayLabels.map((label) => (
          <span key={label} className="date-cal__label">
            {label}
          </span>
        ))}
        {grid.weeks.map((week) => (
          <div key={week.weekNumber} className="date-cal__row">
            {config.showWeekNumber && <span className="date-cal__wk">{week.weekNumber}</span>}
            {week.days.map((d) => (
              <span
                key={`${d.month}-${d.day}`}
                className={[
                  'date-cal__day',
                  !d.inMonth && 'is-outside',
                  d.isWeekend && 'is-weekend',
                  d.isToday && config.highlightToday && 'is-today',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {d.day}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DateCard({ config, layout }: CardProps<DateConfig>) {
  // A data só muda à meia-noite, mas o tique por minuto é barato e já cobre retomadas.
  const now = useNow('minute');
  const monthYear = `${MONTHS[now.getMonth()]!} de ${now.getFullYear()}`;

  switch (layout) {
    case 'calendario':
      return <Calendar now={now} config={config} />;
    case 'dia-semana': {
      const text = formatDateText(now, 'weekday');
      return (
        <div className="date date--weekday">
          <span className="date__primary">{capitalize(text.primary)}</span>
          <span className="date__secondary">{text.secondary}</span>
        </div>
      );
    }
    case 'completa':
      return (
        <div className="date date--full">
          <span className="date__primary">{capitalize(formatDateText(now, 'full').primary)}</span>
        </div>
      );
    default: {
      const text = formatDateText(now, 'day-week');
      return (
        <div className="date date--dayweek">
          <span className="date__day">{text.primary}</span>
          <span className="date__info">
            <span className="date__weekday">{capitalize(text.secondary ?? '')}</span>
            <span className="date__month">{monthYear}</span>
            {config.showWeekNumber && (
              <span className="date__week">Semana {isoWeekNumber(now)}</span>
            )}
          </span>
        </div>
      );
    }
  }
}
