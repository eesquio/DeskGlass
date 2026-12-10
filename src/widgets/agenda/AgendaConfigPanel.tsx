import { useState } from 'react';
import { Toggle } from '@ui/controls';
import { ConfirmButton } from '@ui/ConfirmButton';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { useNow } from '@ui/useNow';
import { systemTimeZone } from '@shared/recurrence';
import type { ConfigPanelProps } from '../types';
import {
  MAX_LOCATION,
  MAX_NOTES,
  MAX_TITLE,
  dayTitle,
  splitByToday,
  todayDate,
  type AgendaDoc,
  type AgendaOp,
  type Appointment,
} from './logic';
import type { AgendaConfig } from './manifest';
import '@ui/panelList.css';

const DOMAIN = 'agenda';

type Draft = Omit<Appointment, 'id' | 'source'>;

const send = (op: AgendaOp) => mutateWidgetData(DOMAIN, op);

const when = (a: Appointment, today: string) =>
  `${dayTitle(a.date, today)}, ${!a.start ? 'dia todo' : a.end ? `${a.start}–${a.end}` : a.start}`;

export function AgendaConfigPanel({ config, onChange }: ConfigPanelProps<AgendaConfig>) {
  const doc = useWidgetData<AgendaDoc>(DOMAIN);
  const now = useNow('minute').getTime();
  const today = todayDate(now, systemTimeZone());
  const [editing, setEditing] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);

  const { upcoming, past } = doc ? splitByToday(doc, today) : { upcoming: [], past: [] };
  const shown = showPast ? [...upcoming, ...past] : upcoming;

  return (
    <>
      <Toggle
        label="Mostrar o local"
        checked={config.showLocation}
        onChange={(showLocation) => onChange({ ...config, showLocation })}
      />

      <section className="dg-plist" aria-label="Compromissos">
        <div className="dg-plist__head">
          <h3>Compromissos</h3>
          {editing === null && (
            <button type="button" className="dg-btn" onClick={() => setEditing('new')}>
              Novo compromisso
            </button>
          )}
        </div>

        {editing === 'new' && (
          <AppointmentForm
            initial={{ title: '', date: today, start: '', end: '', location: '', notes: '' }}
            submitLabel="Criar compromisso"
            onSubmit={(d) => send({ type: 'add', ...d })}
            onClose={() => setEditing(null)}
          />
        )}

        {doc !== null && upcoming.length === 0 && editing !== 'new' && (
          <p className="dg-panel-hint">Nenhum compromisso de hoje em diante.</p>
        )}

        <ul className="dg-plist__items">
          {shown.map((a) =>
            editing === a.id ? (
              <li key={a.id}>
                <AppointmentForm
                  initial={a}
                  submitLabel="Salvar"
                  onSubmit={(d) => send({ type: 'update', id: a.id, ...d })}
                  onClose={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={a.id} className={`dg-plist__row${a.date < today ? ' is-off' : ''}`}>
                <div className="dg-plist__text">
                  <strong>{a.title}</strong>
                  <span>
                    {when(a, today)}
                    {a.location ? `, ${a.location}` : ''}
                  </span>
                  {a.notes && <span className="dg-plist__notes">{a.notes}</span>}
                </div>
                <div className="dg-plist__actions">
                  {editing === null && (
                    <button
                      type="button"
                      className="dg-btn dg-btn--quiet"
                      onClick={() => setEditing(a.id)}
                    >
                      Editar
                    </button>
                  )}
                  <ConfirmButton
                    label={`Excluir o compromisso "${a.title}"`}
                    onConfirm={() => void send({ type: 'remove', id: a.id })}
                  >
                    Excluir
                  </ConfirmButton>
                </div>
              </li>
            ),
          )}
        </ul>

        {past.length > 0 && (
          <button
            type="button"
            className="dg-btn dg-btn--quiet"
            onClick={() => setShowPast(!showPast)}
          >
            {showPast ? 'Esconder os anteriores' : `Mostrar os anteriores (${past.length})`}
          </button>
        )}
      </section>

      <p className="dg-panel-hint">
        Os compromissos são os mesmos em todos os cards de Agenda e ficam em data\agenda.json. Por
        enquanto são cadastrados aqui; a agenda já está preparada para receber outras fontes (como o
        Google Calendar) numa versão futura.
      </p>
    </>
  );
}

function AppointmentForm(props: {
  initial: Draft;
  submitLabel: string;
  onSubmit(draft: Draft): Promise<boolean>;
  onClose(): void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: props.initial.title,
    date: props.initial.date,
    start: props.initial.start,
    end: props.initial.end,
    location: props.initial.location,
    notes: props.initial.notes,
  }));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));

  const problem =
    draft.title.trim() === ''
      ? 'Dê um título ao compromisso.'
      : draft.date === ''
        ? 'Escolha a data.'
        : draft.end && !draft.start
          ? 'Para ter fim, o compromisso precisa de um início.'
          : draft.end && draft.end <= draft.start
            ? 'O fim precisa ser depois do início.'
            : null;
  const canSave = problem === null && !saving;

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    const ok = await props.onSubmit(draft);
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
        <span>Título</span>
        <input
          type="text"
          value={draft.title}
          maxLength={MAX_TITLE}
          placeholder="Ex.: Reunião de equipe"
          spellCheck={false}
          autoFocus
          onChange={(e) => set({ title: e.target.value })}
        />
      </label>
      <label className="dg-textfield">
        <span>Data</span>
        <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
      </label>
      <div className="dg-pform__pair">
        <label className="dg-textfield">
          <span>Início (vazio = dia todo)</span>
          <input type="time" value={draft.start} onChange={(e) => set({ start: e.target.value })} />
        </label>
        <label className="dg-textfield">
          <span>Fim (opcional)</span>
          <input type="time" value={draft.end} onChange={(e) => set({ end: e.target.value })} />
        </label>
      </div>
      <label className="dg-textfield">
        <span>Local (opcional)</span>
        <input
          type="text"
          value={draft.location}
          maxLength={MAX_LOCATION}
          spellCheck={false}
          onChange={(e) => set({ location: e.target.value })}
        />
      </label>
      <label className="dg-textfield">
        <span>Observação (opcional)</span>
        <input
          type="text"
          value={draft.notes}
          maxLength={MAX_NOTES}
          spellCheck={false}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </label>
      {problem && draft.title !== '' && <p className="dg-pform__note is-warn">{problem}</p>}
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
