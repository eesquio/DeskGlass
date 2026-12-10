import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { useWidgetData } from '@ui/data';
import { PlusIcon } from '@ui/icons';
import { openCardSettings } from '@ui/services';
import { useNow } from '@ui/useNow';
import {
  formatWall,
  instantToWall,
  relativeWhen,
  repeatLabel,
  systemTimeZone,
} from '@shared/recurrence';
import type { CardProps } from '../types';
import { defaultReminderAt, upcomingReminders, type Reminder, type RemindersDoc } from './logic';
import type { RemindersConfig } from './manifest';
import '@ui/cardControls.css';
import './reminders.css';

const DOMAIN = 'reminders';
const HOUR = 3_600_000;

/** Exemplo da galeria, relativo à hora atual para parecer de verdade. */
function sample(now: number, timeZone: string): RemindersDoc {
  const at = (ms: number, hour: number, minute: number) =>
    formatWall({ ...instantToWall(ms, timeZone), hour, minute });
  const base = { notes: '', sound: true, enabled: true, handledUntil: now };
  return {
    schemaVersion: 1,
    reminders: [
      {
        ...base,
        id: 'a',
        title: 'Tomar remédio',
        at: defaultReminderAt(now + HOUR, timeZone),
        repeat: 'daily',
        notes: 'Depois do almoço',
      },
      {
        ...base,
        id: 'b',
        title: 'Reunião de equipe',
        at: at(now + 24 * HOUR, 9, 30),
        repeat: 'weekly',
      },
      {
        ...base,
        id: 'c',
        title: 'Aniversário da Ana',
        at: at(now + 12 * 24 * HOUR, 8, 0),
        repeat: 'yearly',
      },
      {
        ...base,
        id: 'd',
        title: 'Pagar a internet',
        at: at(now + 5 * 24 * HOUR, 10, 0),
        repeat: 'monthly',
      },
    ],
  };
}

export function RemindersCard({ config, layout }: CardProps<RemindersConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<RemindersDoc>(DOMAIN);
  const now = useNow('minute').getTime();
  const timeZone = systemTimeZone();
  const readOnly = preview;
  const content = readOnly && !doc?.reminders.length ? sample(now, timeZone) : doc;
  if (!content) return <div className="rem" />;

  const all = upcomingReminders(content, timeZone);
  const active = all.filter((x) => x.reminder.enabled && x.next !== null);
  const shown = layout === 'lista' ? all : active;
  const edit = () => openCardSettings(cardId);

  return (
    <div className={`rem rem--${layout}`}>
      <header className="rem__head">
        <span className="rem__title">{config.title.trim() || 'Lembretes'}</span>
        <CardButton label="Novo lembrete" readOnly={readOnly} onClick={edit}>
          <PlusIcon />
        </CardButton>
      </header>
      <div className="rem__scroll dg-scroll" data-interactive={readOnly ? undefined : true}>
        {shown.length === 0 && (
          <p className="rem__empty">
            {all.length === 0
              ? 'Nenhum lembrete. Use o + para criar o primeiro.'
              : 'Nenhum lembrete ativo pela frente.'}
          </p>
        )}
        <ul className="rem__list">
          {shown.map(({ reminder, next }) => (
            <Row
              key={reminder.id}
              reminder={reminder}
              next={next}
              now={now}
              timeZone={timeZone}
              showNotes={config.showNotes}
              readOnly={readOnly}
              onOpen={edit}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Row(props: {
  reminder: Reminder;
  next: number | null;
  now: number;
  timeZone: string;
  showNotes: boolean;
  readOnly: boolean;
  onOpen(): void;
}) {
  const { reminder, next } = props;
  const off = !reminder.enabled || next === null;
  const when = !reminder.enabled
    ? 'Desativado'
    : next === null
      ? 'Já passou'
      : relativeWhen(next, props.now, props.timeZone);
  const soon = next !== null && reminder.enabled && next - props.now < HOUR;
  const body = (
    <>
      <span className={`rem__when${soon ? ' is-soon' : ''}`}>{when}</span>
      <span className="rem__name">{reminder.title}</span>
      <span className="rem__repeat">{repeatLabel(reminder.repeat, reminder.at)}</span>
      {props.showNotes && reminder.notes && <span className="rem__notes">{reminder.notes}</span>}
    </>
  );
  return (
    <li className={`rem__row${off ? ' is-off' : ''}`}>
      {props.readOnly ? (
        <div className="rem__item">{body}</div>
      ) : (
        <button
          type="button"
          className="rem__item"
          data-interactive
          title="Editar nas configurações"
          onClick={props.onOpen}
        >
          {body}
        </button>
      )}
    </li>
  );
}
