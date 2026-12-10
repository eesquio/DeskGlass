import type { ReactNode } from 'react';
import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { useWidgetData } from '@ui/data';
import { PlusIcon } from '@ui/icons';
import { openCardSettings } from '@ui/services';
import { useNow } from '@ui/useNow';
import { instantToWall, systemTimeZone } from '@shared/recurrence';
import type { PerCardDoc } from '../data';
import type { CardProps } from '../types';
import {
  countdownDisplay,
  emptyCountdown,
  eventDateLabel,
  sortEvents,
  type CountdownContent,
  type CountdownEvent,
  type CountdownState,
} from './logic';
import type { CountdownConfig } from './manifest';
import '@ui/cardControls.css';
import './countdown.css';

const DOMAIN = 'countdown';
const DAY = 86_400_000;
const EMPTY = emptyCountdown();

/** Exemplo da galeria, relativo a hoje. */
function sample(now: number, timeZone: string): CountdownContent {
  const date = (days: number) => {
    const w = instantToWall(now + days * DAY, timeZone);
    return `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`;
  };
  return {
    events: [
      { id: 'a', name: 'Viagem para a praia', date: date(23), time: '', yearly: false },
      { id: 'b', name: 'Show no sábado', date: date(5), time: '21:00', yearly: false },
      { id: 'c', name: 'Aniversário da Ana', date: date(58), time: '', yearly: true },
    ],
  };
}

type Item = { event: CountdownEvent; state: CountdownState };

export function CountdownCard({ config, layout }: CardProps<CountdownConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<CountdownContent>>(DOMAIN);
  const now = useNow('minute').getTime();
  const timeZone = systemTimeZone();
  const saved = doc?.cards[cardId];
  const readOnly = preview;
  const content = readOnly && !saved?.events.length ? sample(now, timeZone) : (saved ?? EMPTY);
  if (!readOnly && doc === null) return <div className="cd" />;

  const all = sortEvents(content, now, timeZone);
  const items = config.showPast ? all : all.filter((x) => x.state.status !== 'past');
  const year = instantToWall(now, timeZone).year;
  const edit = () => openCardSettings(cardId);
  const add = (
    <CardButton label="Novo evento" readOnly={readOnly} onClick={edit}>
      <PlusIcon />
    </CardButton>
  );

  if (layout === 'destaque') {
    const [first, ...rest] = items;
    return (
      <div className="cd cd--destaque">
        {first ? (
          <Highlight item={first} year={year} readOnly={readOnly} onOpen={edit} />
        ) : (
          <Empty hasAny={all.length > 0} add={add} />
        )}
        {rest.length > 0 && (
          <ul className="cd__more">
            {rest.slice(0, 2).map(({ event, state }) => (
              <li key={event.id}>
                <span className="cd__more-name">{event.name}</span>
                <span className="cd__more-value">{short(state, event.time)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="cd cd--lista">
      <header className="cd__head">
        <span className="cd__title">{config.title.trim() || 'Contagem regressiva'}</span>
        {add}
      </header>
      <div className="cd__scroll dg-scroll" data-interactive={readOnly ? undefined : true}>
        {items.length === 0 && <Empty hasAny={all.length > 0} />}
        <ul className="cd__list">
          {items.map((item) => (
            <Row key={item.event.id} item={item} year={year} readOnly={readOnly} onOpen={edit} />
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Versão curta para a linha de baixo do Destaque: "12 dias", "Hoje", "5 h". */
function short(state: CountdownState, time: string): string {
  const { value, unit } = countdownDisplay(state, time);
  if (state.status === 'past') return unit;
  return unit === 'dia' || unit === 'dias' ? `${value} ${unit}` : value;
}

function Empty({ hasAny, add }: { hasAny: boolean; add?: ReactNode }) {
  return (
    <div className="cd__empty">
      <p>{hasAny ? 'Os eventos deste card já passaram.' : 'Nenhum evento ainda.'}</p>
      {add && <span className="cd__empty-add">{add}</span>}
    </div>
  );
}

function Clickable(props: {
  readOnly: boolean;
  className: string;
  onOpen(): void;
  children: ReactNode;
}) {
  if (props.readOnly) return <div className={props.className}>{props.children}</div>;
  return (
    <button
      type="button"
      className={props.className}
      data-interactive
      title="Editar nas configurações"
      onClick={props.onOpen}
    >
      {props.children}
    </button>
  );
}

function Row({
  item,
  year,
  readOnly,
  onOpen,
}: {
  item: Item;
  year: number;
  readOnly: boolean;
  onOpen(): void;
}) {
  const { event, state } = item;
  const { value, unit } = countdownDisplay(state, event.time);
  return (
    <li className={`cd__row is-${state.status}`}>
      <Clickable readOnly={readOnly} className="cd__item" onOpen={onOpen}>
        <span className="cd__text">
          <span className="cd__name">{event.name}</span>
          <span className="cd__date">{eventDateLabel(state.date, event.time, year)}</span>
        </span>
        <span className="cd__count">
          <span className="cd__value">{value}</span>
          {unit && <span className="cd__unit">{unit}</span>}
        </span>
      </Clickable>
    </li>
  );
}

function Highlight({
  item,
  year,
  readOnly,
  onOpen,
}: {
  item: Item;
  year: number;
  readOnly: boolean;
  onOpen(): void;
}) {
  const { event, state } = item;
  const { value, unit } = countdownDisplay(state, event.time);
  return (
    <Clickable readOnly={readOnly} className={`cd__hero is-${state.status}`} onOpen={onOpen}>
      <span className="cd__hero-value">{value}</span>
      {unit && <span className="cd__hero-unit">{unit}</span>}
      <span className="cd__hero-name">{event.name}</span>
      <span className="cd__date">{eventDateLabel(state.date, event.time, year)}</span>
    </Clickable>
  );
}
