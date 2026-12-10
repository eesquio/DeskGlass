import { useState } from 'react';
import { TextField, Toggle } from '@ui/controls';
import { ConfirmButton } from '@ui/ConfirmButton';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { useNow } from '@ui/useNow';
import { instantToWall, systemTimeZone } from '@shared/recurrence';
import type { PerCardDoc } from '../data';
import type { ConfigPanelProps } from '../types';
import {
  MAX_EVENT_NAME,
  countdown,
  countdownDisplay,
  eventDateLabel,
  isValidDate,
  sortEvents,
  type CountdownContent,
  type CountdownEvent,
  type CountdownOp,
} from './logic';
import type { CountdownConfig } from './manifest';
import '@ui/panelList.css';

const DOMAIN = 'countdown';

type Draft = Omit<CountdownEvent, 'id'>;

export function CountdownConfigPanel({
  cardId,
  config,
  onChange,
}: ConfigPanelProps<CountdownConfig>) {
  const doc = useWidgetData<PerCardDoc<CountdownContent>>(DOMAIN);
  const now = useNow('minute').getTime();
  const timeZone = systemTimeZone();
  const [editing, setEditing] = useState<string | null>(null);
  const send = (op: CountdownOp) => mutateWidgetData(DOMAIN, { cardId, op });

  const content = doc?.cards[cardId];
  const list = content ? sortEvents(content, now, timeZone) : [];
  const today = instantToWall(now, timeZone);
  const todayText = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`;

  return (
    <>
      <TextField
        label="Nome do card"
        hint="Aparece no topo do modelo Lista."
        value={config.title}
        maxLength={40}
        placeholder="Contagem regressiva"
        onChange={(title) => onChange({ ...config, title })}
      />
      <Toggle
        label="Mostrar eventos que já passaram"
        hint="Ficam no fim da lista, apagados."
        checked={config.showPast}
        onChange={(showPast) => onChange({ ...config, showPast })}
      />

      <section className="dg-plist" aria-label="Eventos">
        <div className="dg-plist__head">
          <h3>Eventos</h3>
          {editing === null && (
            <button type="button" className="dg-btn" onClick={() => setEditing('new')}>
              Novo evento
            </button>
          )}
        </div>

        {editing === 'new' && (
          <EventForm
            initial={{ name: '', date: todayText, time: '', yearly: false }}
            now={now}
            timeZone={timeZone}
            submitLabel="Criar evento"
            onSubmit={(d) => send({ type: 'add', ...d })}
            onClose={() => setEditing(null)}
          />
        )}

        {doc !== null && list.length === 0 && editing !== 'new' && (
          <p className="dg-panel-hint">Nenhum evento neste card. Crie o primeiro em Novo evento.</p>
        )}

        <ul className="dg-plist__items">
          {list.map(({ event, state }) =>
            editing === event.id ? (
              <li key={event.id}>
                <EventForm
                  initial={event}
                  now={now}
                  timeZone={timeZone}
                  submitLabel="Salvar"
                  onSubmit={(d) => send({ type: 'update', id: event.id, ...d })}
                  onClose={() => setEditing(null)}
                />
              </li>
            ) : (
              <li
                key={event.id}
                className={`dg-plist__row${state.status === 'past' ? ' is-off' : ''}`}
              >
                <div className="dg-plist__text">
                  <strong>{event.name}</strong>
                  <span>
                    {eventDateLabel(state.date, event.time, today.year)}
                    {event.yearly ? ', todo ano' : ''}
                    {', '}
                    {summary(countdownDisplay(state, event.time))}
                  </span>
                </div>
                <div className="dg-plist__actions">
                  {editing === null && (
                    <button
                      type="button"
                      className="dg-btn dg-btn--quiet"
                      onClick={() => setEditing(event.id)}
                    >
                      Editar
                    </button>
                  )}
                  <ConfirmButton
                    label={`Excluir o evento "${event.name}"`}
                    onConfirm={() => void send({ type: 'remove', id: event.id })}
                  >
                    Excluir
                  </ConfirmButton>
                </div>
              </li>
            ),
          )}
        </ul>
      </section>

      <p className="dg-panel-hint">
        Os eventos são deste card e ficam em data\countdown.json. Com “Todo ano”, a contagem vai até
        o próximo aniversário da data (29/2 conta até 28/2 nos anos comuns).
      </p>
    </>
  );
}

/** "faltam 12 dias", "hoje", "faltam 5 h 20 min", "já passou há 4 dias". */
function summary({ value, unit }: { value: string; unit: string }): string {
  if (value === 'Hoje') return unit ? `hoje ${unit}` : 'hoje';
  if (value === 'Já passou') return `já passou (${unit})`;
  if (unit === 'faltam') return `faltam ${value}`;
  if (unit.startsWith('hoje')) return `${unit}, faltam ${value}`;
  return `faltam ${value} ${unit}`;
}

function EventForm(props: {
  initial: Draft;
  now: number;
  timeZone: string;
  submitLabel: string;
  onSubmit(draft: Draft): Promise<boolean>;
  onClose(): void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    name: props.initial.name,
    date: props.initial.date,
    time: props.initial.time,
    yearly: props.initial.yearly,
  }));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));

  const validDate = isValidDate(draft.date);
  const preview = validDate ? countdown({ id: '', ...draft }, props.now, props.timeZone) : null;
  const canSave = draft.name.trim() !== '' && validDate && !saving;

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    const ok = await props.onSubmit({ ...draft, name: draft.name.trim() });
    setSaving(false);
    if (ok) props.onClose();
    else setFailed(true);
  };

  return (
    <form
      className="dg-pform"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') props.onClose();
      }}
    >
      <label className="dg-textfield">
        <span>Nome</span>
        <input
          type="text"
          value={draft.name}
          maxLength={MAX_EVENT_NAME}
          placeholder="Ex.: Viagem para a praia"
          spellCheck={false}
          autoFocus
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <div className="dg-pform__pair">
        <label className="dg-textfield">
          <span>Data</span>
          <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="dg-textfield">
          <span>Hora (opcional)</span>
          <input type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
        </label>
      </div>
      <p className={`dg-pform__note${preview?.status === 'past' ? ' is-warn' : ''}`}>
        {preview === null
          ? 'Escolha a data.'
          : `${summary(countdownDisplay(preview, draft.time)).replace(/^./, (c) => c.toUpperCase())}.`}
      </p>
      <Toggle
        label="Todo ano (aniversários)"
        hint="Depois da data, a contagem recomeça para o ano seguinte."
        checked={draft.yearly}
        onChange={(yearly) => set({ yearly })}
      />
      {failed && <p className="dg-pform__note is-warn">Não foi possível salvar. Tente de novo.</p>}
      <div className="dg-pform__buttons">
        <button type="submit" className="dg-btn dg-btn--primary" disabled={!canSave}>
          {props.submitLabel}
        </button>
        <button type="button" className="dg-btn dg-btn--quiet" onClick={props.onClose}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
