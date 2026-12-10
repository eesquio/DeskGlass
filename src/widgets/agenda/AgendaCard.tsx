import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { useWidgetData } from '@ui/data';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@ui/icons';
import { openCardSettings } from '@ui/services';
import { useNow } from '@ui/useNow';
import { instantToWall, systemTimeZone } from '@shared/recurrence';
import type { CardProps } from '../types';
import {
  dayTitle,
  dayView,
  localProvider,
  shiftDate,
  timelineLanes,
  timelineRange,
  timeToHours,
  todayDate,
  type AgendaDoc,
  type Appointment,
  type AppointmentStatus,
} from './logic';
import type { AgendaConfig } from './manifest';
import '@ui/cardControls.css';
import './agenda.css';

const DOMAIN = 'agenda';

/** Exemplo da galeria: um dia comum, hoje. */
function sample(today: string): AgendaDoc {
  const a = (id: string, title: string, start: string, end: string, location = '') =>
    ({ id, source: 'local', title, date: today, start, end, location, notes: '' }) as const;
  return {
    schemaVersion: 1,
    appointments: [
      a('a', 'Aniversário do Pedro', '', ''),
      a('b', 'Reunião de equipe', '09:00', '10:00', 'Sala 3'),
      a('c', 'Almoço com a Bia', '12:30', '13:30', 'Centro'),
      a('d', 'Dentista', '16:00', '17:00', 'Clínica Sorriso'),
    ],
  };
}

const timeText = (a: Appointment) =>
  !a.start ? 'Dia todo' : a.end ? `${a.start}–${a.end}` : a.start;

export function AgendaCard({ config, layout }: CardProps<AgendaConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<AgendaDoc>(DOMAIN);
  const now = useNow('minute').getTime();
  const timeZone = systemTimeZone();
  const [offset, setOffset] = useState(0);
  const readOnly = preview;

  const today = todayDate(now, timeZone);
  const date = shiftDate(today, offset);
  const content = readOnly && !doc?.appointments.length ? sample(today) : doc;
  if (!content) return <div className="ag" />;

  const view = dayView(localProvider(content).appointmentsOn(date), date, now, timeZone);
  const open = () => openCardSettings(cardId);
  const wall = instantToWall(now, timeZone);

  return (
    <div className={`ag ag--${layout}`}>
      <header className="ag__head">
        <CardButton label="Dia anterior" readOnly={readOnly} onClick={() => setOffset(offset - 1)}>
          <ChevronLeftIcon />
        </CardButton>
        <span className="ag__day">{dayTitle(date, today)}</span>
        <CardButton label="Próximo dia" readOnly={readOnly} onClick={() => setOffset(offset + 1)}>
          <ChevronRightIcon />
        </CardButton>
        <span className="ag__spacer" />
        {offset !== 0 && !readOnly && (
          <button type="button" className="ag__today" data-interactive onClick={() => setOffset(0)}>
            Hoje
          </button>
        )}
        <CardButton label="Novo compromisso" readOnly={readOnly} onClick={open}>
          <PlusIcon />
        </CardButton>
      </header>

      {layout === 'linha' ? (
        <Timeline
          date={date}
          items={view.items}
          nextId={view.nextId}
          showLocation={config.showLocation}
          nowHours={offset === 0 ? wall.hour + wall.minute / 60 : null}
          readOnly={readOnly}
          onOpen={open}
        />
      ) : (
        <div className="ag__scroll dg-scroll" data-interactive={readOnly ? undefined : true}>
          {view.items.length === 0 && <p className="ag__empty">Nenhum compromisso neste dia.</p>}
          <ul className="ag__list">
            {view.items.map(({ appointment: a, status }) => (
              <li
                key={a.id}
                className={`ag__row is-${status}${a.id === view.nextId ? ' is-next' : ''}`}
              >
                <Clickable readOnly={readOnly} className="ag__item" onOpen={open}>
                  <span className="ag__time">{timeText(a)}</span>
                  <span className="ag__text">
                    <span className="ag__title">{a.title}</span>
                    {config.showLocation && a.location && (
                      <span className="ag__place">{a.location}</span>
                    )}
                  </span>
                  {status === 'now' && <span className="ag__badge">Agora</span>}
                </Clickable>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Clickable(props: {
  readOnly: boolean;
  className: string;
  style?: CSSProperties;
  onOpen(): void;
  children: ReactNode;
}) {
  if (props.readOnly) {
    return (
      <div className={props.className} style={props.style}>
        {props.children}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={props.className}
      style={props.style}
      data-interactive
      title="Editar nas configurações"
      onClick={props.onOpen}
    >
      {props.children}
    </button>
  );
}

function Timeline(props: {
  date: string;
  items: { appointment: Appointment; status: AppointmentStatus }[];
  nextId: string | null;
  showLocation: boolean;
  nowHours: number | null;
  readOnly: boolean;
  onOpen(): void;
}) {
  const appointments = props.items.map((i) => i.appointment);
  const { startHour, endHour } = timelineRange(appointments);
  const span = endHour - startHour;
  const lanes = timelineLanes(appointments);
  const pos = (h: number) => `${((h - startHour) / span) * 100}%`;
  const allDay = props.items.filter((i) => !i.appointment.start);
  const timed = props.items.filter((i) => i.appointment.start);

  // Ao abrir e ao trocar de dia: rola até agora (hoje) ou até o primeiro compromisso.
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef<string | null>(null);
  const firstStart = timed[0] ? timeToHours(timed[0].appointment.start) : startHour;
  const anchorHour = props.nowHours ?? firstStart;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    // Sem instanceof: o card vive noutra janela (outro HTMLElement).
    const inner = el?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !inner || scrolledFor.current === props.date) return;
    scrolledFor.current = props.date;
    const y = ((anchorHour - startHour) / span) * inner.offsetHeight;
    el.scrollTop = Math.max(0, y - el.clientHeight / 3);
  }, [props.date, anchorHour, startHour, span]);

  return (
    <div className="ag__timeline-wrap">
      {allDay.length > 0 && (
        <div className="ag__allday">
          {allDay.map(({ appointment: a, status }) => (
            <Clickable
              key={a.id}
              readOnly={props.readOnly}
              className={`ag__chip is-${status}`}
              onOpen={props.onOpen}
            >
              {a.title}
            </Clickable>
          ))}
        </div>
      )}
      <div
        ref={scrollRef}
        className="ag__scroll dg-scroll"
        data-interactive={props.readOnly ? undefined : true}
      >
        <div className="ag__timeline" style={{ '--ag-hours': span } as CSSProperties}>
          {Array.from({ length: span + 1 }, (_, i) => startHour + i).map((h) => (
            <div key={h} className="ag__hour" style={{ top: pos(h) }}>
              <span>{String(h).padStart(2, '0')}h</span>
            </div>
          ))}
          {timed.map(({ appointment: a, status }) => {
            const start = timeToHours(a.start);
            const end = a.end ? timeToHours(a.end) : start + 1;
            const lane = lanes.get(a.id) ?? { lane: 0, lanes: 1 };
            return (
              <Clickable
                key={a.id}
                readOnly={props.readOnly}
                className={`ag__block is-${status}${a.id === props.nextId ? ' is-next' : ''}`}
                style={{
                  top: pos(start),
                  height: `calc(${pos(end)} - ${pos(start)})`,
                  left: `calc(var(--ag-axis) + (100% - var(--ag-axis)) * ${lane.lane / lane.lanes})`,
                  width: `calc((100% - var(--ag-axis)) / ${lane.lanes} - 3px)`,
                }}
                onOpen={props.onOpen}
              >
                <span className="ag__block-title">{a.title}</span>
                <span className="ag__block-meta">
                  {timeText(a)}
                  {props.showLocation && a.location ? `, ${a.location}` : ''}
                </span>
              </Clickable>
            );
          })}
          {props.nowHours !== null && props.nowHours >= startHour && props.nowHours <= endHour && (
            <div className="ag__now" style={{ top: pos(props.nowHours) }} aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
