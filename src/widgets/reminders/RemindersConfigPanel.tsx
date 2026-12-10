import { useState } from 'react';
import { TextField, Toggle } from '@ui/controls';
import { ConfirmButton } from '@ui/ConfirmButton';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { useNow } from '@ui/useNow';
import {
  nextOccurrence,
  parseWall,
  relativeWhen,
  repeatLabel,
  systemTimeZone,
  type Repeat,
} from '@shared/recurrence';
import type { ConfigPanelProps } from '../types';
import {
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  defaultReminderAt,
  upcomingReminders,
  type Reminder,
  type RemindersDoc,
  type RemindersOp,
} from './logic';
import type { RemindersConfig } from './manifest';
import '@ui/panelList.css';

const DOMAIN = 'reminders';

const REPEAT_OPTIONS: { value: Repeat; label: string }[] = [
  { value: 'none', label: 'Não repete' },
  { value: 'daily', label: 'Todo dia' },
  { value: 'weekly', label: 'Toda semana' },
  { value: 'monthly', label: 'Todo mês' },
  { value: 'yearly', label: 'Todo ano (aniversários)' },
];

interface Draft {
  title: string;
  notes: string;
  at: string;
  repeat: Repeat;
  sound: boolean;
}

const send = (op: RemindersOp) => mutateWidgetData(DOMAIN, op);

export function RemindersConfigPanel({ config, onChange }: ConfigPanelProps<RemindersConfig>) {
  const doc = useWidgetData<RemindersDoc>(DOMAIN);
  const now = useNow('minute').getTime();
  const timeZone = systemTimeZone();
  /** 'new' = formulário de lembrete novo; id = editando aquele lembrete. */
  const [editing, setEditing] = useState<string | null>(null);

  const list = doc ? upcomingReminders(doc, timeZone) : [];
  const editingReminder = doc?.reminders.find((r) => r.id === editing);

  return (
    <>
      <TextField
        label="Nome do card"
        value={config.title}
        maxLength={40}
        placeholder="Lembretes"
        onChange={(title) => onChange({ ...config, title })}
      />
      <Toggle
        label="Mostrar a observação no card"
        checked={config.showNotes}
        onChange={(showNotes) => onChange({ ...config, showNotes })}
      />

      <section className="dg-plist" aria-label="Lembretes">
        <div className="dg-plist__head">
          <h3>Lembretes</h3>
          {editing === null && (
            <button type="button" className="dg-btn" onClick={() => setEditing('new')}>
              Novo lembrete
            </button>
          )}
        </div>

        {editing === 'new' && (
          <ReminderForm
            initial={{
              title: '',
              notes: '',
              at: defaultReminderAt(now, timeZone),
              repeat: 'none',
              sound: true,
            }}
            now={now}
            timeZone={timeZone}
            submitLabel="Criar lembrete"
            onSubmit={(d) => send({ type: 'add', ...d })}
            onClose={() => setEditing(null)}
          />
        )}

        {doc === null && <p className="dg-panel-hint">Carregando…</p>}
        {doc !== null && list.length === 0 && editing !== 'new' && (
          <p className="dg-panel-hint">Nenhum lembrete ainda. Crie o primeiro em Novo lembrete.</p>
        )}

        <ul className="dg-plist__items">
          {list.map(({ reminder, next }) =>
            editingReminder?.id === reminder.id ? (
              <li key={reminder.id}>
                <ReminderForm
                  initial={reminder}
                  now={now}
                  timeZone={timeZone}
                  submitLabel="Salvar"
                  onSubmit={(d) => send({ type: 'update', id: reminder.id, ...d })}
                  onClose={() => setEditing(null)}
                />
              </li>
            ) : (
              <ReminderRow
                key={reminder.id}
                reminder={reminder}
                next={next}
                now={now}
                timeZone={timeZone}
                onEdit={editing === null ? () => setEditing(reminder.id) : undefined}
              />
            ),
          )}
        </ul>
      </section>

      <p className="dg-panel-hint">
        Os lembretes são os mesmos em todos os cards de Lembretes e avisam mesmo com os cards
        ocultos. Com o PC desligado ou suspenso na hora marcada, o aviso aparece uma vez assim que o
        DeskGlass voltar, dizendo para quando era. Sem nenhum card de Lembretes, os avisos ficam
        pausados (nada é apagado). Ficam em data\reminders.json.
      </p>
    </>
  );
}

function ReminderRow(props: {
  reminder: Reminder;
  next: number | null;
  now: number;
  timeZone: string;
  onEdit?: () => void;
}) {
  const { reminder, next } = props;
  const when =
    next === null ? 'Já passou' : `Próximo: ${relativeWhen(next, props.now, props.timeZone)}`;
  return (
    <li className={`dg-plist__row${reminder.enabled ? '' : ' is-off'}`}>
      <label className="dg-plist__switch" title={reminder.enabled ? 'Desativar' : 'Ativar'}>
        <input
          type="checkbox"
          checked={reminder.enabled}
          aria-label={`Lembrete "${reminder.title}" ativo`}
          onChange={(e) =>
            void send({ type: 'set-enabled', id: reminder.id, enabled: e.target.checked })
          }
        />
        <span className="dg-toggle__track" aria-hidden="true" />
      </label>
      <div className="dg-plist__text">
        <strong>{reminder.title}</strong>
        <span>
          {repeatLabel(reminder.repeat, reminder.at)}
          {reminder.enabled ? `, ${when.charAt(0).toLowerCase()}${when.slice(1)}` : ', desativado'}
          {reminder.sound ? '' : ', sem som'}
        </span>
        {reminder.notes && <span className="dg-plist__notes">{reminder.notes}</span>}
      </div>
      <div className="dg-plist__actions">
        {props.onEdit && (
          <button type="button" className="dg-btn dg-btn--quiet" onClick={props.onEdit}>
            Editar
          </button>
        )}
        <ConfirmButton
          label={`Excluir o lembrete "${reminder.title}"`}
          onConfirm={() => void send({ type: 'remove', id: reminder.id })}
        >
          Excluir
        </ConfirmButton>
      </div>
    </li>
  );
}

function ReminderForm(props: {
  initial: Draft;
  now: number;
  timeZone: string;
  submitLabel: string;
  onSubmit(draft: Draft): Promise<boolean>;
  onClose(): void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: props.initial.title,
    notes: props.initial.notes,
    at: props.initial.at,
    repeat: props.initial.repeat,
    sound: props.initial.sound,
  }));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));

  const validAt = parseWall(draft.at) !== null;
  const next = validAt ? nextOccurrence(draft.at, draft.repeat, props.now, props.timeZone) : null;
  const canSave = draft.title.trim() !== '' && validAt && !saving;

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    const ok = await props.onSubmit({ ...draft, title: draft.title.trim() });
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
          maxLength={MAX_TITLE_LENGTH}
          placeholder="Ex.: Tomar remédio"
          spellCheck={false}
          autoFocus
          onChange={(e) => set({ title: e.target.value })}
        />
      </label>
      <div className="dg-pform__pair">
        <label className="dg-textfield">
          <span>Data e hora</span>
          <input
            type="datetime-local"
            value={draft.at}
            onChange={(e) => set({ at: e.target.value })}
          />
        </label>
        <label className="dg-textfield">
          <span>Repetição</span>
          <select
            className="dg-input"
            value={draft.repeat}
            onChange={(e) => set({ repeat: e.target.value as Repeat })}
          >
            {REPEAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={`dg-pform__note${validAt && next === null ? ' is-warn' : ''}`}>
        {!validAt
          ? 'Escolha a data e a hora.'
          : next === null
            ? 'Essa data já passou: sem repetição, o lembrete não vai avisar.'
            : `${repeatLabel(draft.repeat, draft.at)}. Próximo aviso: ${relativeWhen(next, props.now, props.timeZone)}.`}
      </p>
      <label className="dg-textfield">
        <span>Observação (opcional)</span>
        <input
          type="text"
          value={draft.notes}
          maxLength={MAX_NOTES_LENGTH}
          spellCheck={false}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </label>
      <Toggle
        label="Tocar som"
        hint="Além da notificação do Windows."
        checked={draft.sound}
        onChange={(sound) => set({ sound })}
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
