import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useCardContext } from '@ui/CardContext';
import {
  confirmDialog,
  copyText,
  mutateWidgetData,
  readClipboardText,
  useWidgetData,
} from '@ui/data';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  PasteIcon,
  PlusIcon,
  TrashIcon,
} from '@ui/icons';
import type { PerCardDoc } from '../data';
import type { CardProps } from '../types';
import {
  MAX_NOTES,
  MAX_NOTE_LENGTH,
  noteTitle,
  notesView,
  type Note,
  type NotesContent,
  type NotesOp,
} from './logic';
import type { NotesConfig } from './manifest';
import '@ui/cardControls.css';
import './notes.css';

const DOMAIN = 'notes';
/** Envio depois que a pessoa para de digitar (e na hora, ao sair do campo). */
const SAVE_DELAY_MS = 300;

const SAMPLE: NotesContent = {
  notes: [
    {
      id: 'a',
      text: 'Ideias para o fim de semana\n\n• Feira de sábado cedo\n• Devolver o livro da biblioteca\n• Testar a receita de pão de fermentação natural',
      updatedAt: 0,
    },
    {
      id: 'b',
      text: 'Reunião de terça\n\nLevar o relatório de vendas e as dúvidas do orçamento.',
      updatedAt: 0,
    },
    { id: 'c', text: 'Presentes de fim de ano', updatedAt: 0 },
  ],
  activeId: 'a',
};

function send(cardId: string, op: NotesOp): Promise<boolean> {
  return mutateWidgetData(DOMAIN, { cardId, op });
}

/** Botão do card; na pré-visualização vira só desenho (nada focável num preview oculto). */
function CardButton(props: {
  label: string;
  readOnly: boolean;
  disabled?: boolean;
  className?: string;
  onClick(): void;
  children: ReactNode;
}) {
  const className = props.className ?? 'dg-cbtn';
  if (props.readOnly) return <span className={className}>{props.children}</span>;
  return (
    <button
      type="button"
      data-interactive
      className={className}
      title={props.label}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

export function NotesCard({ config, layout }: CardProps<NotesConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<NotesContent>>(DOMAIN);
  // Id da nota provisória de um card vazio (criada de verdade na primeira digitação).
  const [fallbackId] = useState(() => crypto.randomUUID());

  const saved = doc?.cards[cardId];
  const content = preview && !saved?.notes.length ? SAMPLE : saved;
  const { notes, active } = notesView(content, fallbackId);
  const readOnly = preview;
  // Antes de carregar, digitar criaria uma nota a mais: espera o documento.
  if (!readOnly && doc === null) return <div className="notes" />;

  const savedCount = saved?.notes.length ?? 0;
  const canAdd = !readOnly && savedCount > 0 && savedCount < MAX_NOTES;
  const index = notes.indexOf(active);
  const activate = (id: string) => void send(cardId, { type: 'activate', id });
  const add = () => void send(cardId, { type: 'add', id: crypto.randomUUID() });

  /** Apaga a nota ativa; com texto, pede confirmação. Retorna true se apagou. */
  const remove = async (text: string): Promise<boolean> => {
    if (text.trim() !== '') {
      const ok = await confirmDialog({
        title: 'Apagar nota',
        message: `Apagar a nota “${noteTitle(text)}”?`,
        detail: 'O texto desta nota será apagado. Esta ação não pode ser desfeita.',
        ok: 'Apagar',
      });
      if (!ok) return false;
    }
    return send(cardId, { type: 'remove', id: active.id });
  };

  const addButton = (
    <CardButton label="Nova nota" readOnly={readOnly} disabled={!canAdd} onClick={add}>
      <PlusIcon />
    </CardButton>
  );

  const pager =
    layout === 'papel' ? (
      <>
        <CardButton
          label="Nota anterior"
          readOnly={readOnly}
          disabled={index <= 0}
          onClick={() => activate(notes[index - 1]!.id)}
        >
          <ChevronLeftIcon />
        </CardButton>
        <span className="notes__pager">
          {index + 1}/{notes.length}
        </span>
        <CardButton
          label="Próxima nota"
          readOnly={readOnly}
          disabled={index >= notes.length - 1}
          onClick={() => activate(notes[index + 1]!.id)}
        >
          <ChevronRightIcon />
        </CardButton>
        {addButton}
      </>
    ) : null;

  const editor = (
    <NoteEditor
      key={active.id}
      cardId={cardId}
      note={active}
      readOnly={readOnly}
      showActions={config.showToolbar}
      canDelete={!readOnly && savedCount > 0}
      footerStart={pager}
      onDelete={remove}
    />
  );

  const tabClass = (note: Note, base: string) =>
    note.id === active.id ? `${base} is-active` : base;

  return (
    <div className={`notes notes--${layout}${config.monospace ? ' notes--mono' : ''}`}>
      {layout === 'abas' && (
        <div className="notes__tabs" data-interactive>
          {notes.map((note) => (
            <CardButton
              key={note.id}
              label={noteTitle(note.text)}
              readOnly={readOnly}
              className={tabClass(note, 'notes__tab')}
              onClick={() => activate(note.id)}
            >
              {noteTitle(note.text)}
            </CardButton>
          ))}
          {addButton}
        </div>
      )}
      {layout === 'lista' && (
        <div className="notes__side">
          <div className="notes__side-head">
            <span>
              {notes.length} {notes.length === 1 ? 'nota' : 'notas'}
            </span>
            {addButton}
          </div>
          <div className="notes__list dg-scroll" data-interactive>
            {notes.map((note) => (
              <CardButton
                key={note.id}
                label={noteTitle(note.text)}
                readOnly={readOnly}
                className={tabClass(note, 'notes__item')}
                onClick={() => activate(note.id)}
              >
                {noteTitle(note.text)}
              </CardButton>
            ))}
          </div>
        </div>
      )}
      {editor}
    </div>
  );
}

interface NoteEditorProps {
  cardId: string;
  note: Note;
  readOnly: boolean;
  showActions: boolean;
  canDelete: boolean;
  footerStart: ReactNode;
  onDelete(text: string): Promise<boolean>;
}

/**
 * Editor de uma nota (montado de novo a cada troca de nota). O rascunho local vale enquanto
 * o campo tem foco ou há envio pendente; fora disso, vale o que está gravado.
 */
function NoteEditor({
  cardId,
  note,
  readOnly,
  showActions,
  canDelete,
  footerStart,
  onDelete,
}: NoteEditorProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const io = useRef({
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    unsent: null as string | null,
    seq: 0,
  });
  const noteId = note.id;

  const text = draft !== null && (focused || waiting) ? draft : note.text;

  // Trocar de nota ou fechar o card: o que ainda não foi enviado vai agora.
  useEffect(() => {
    const s = io.current;
    return () => {
      clearTimeout(s.timer);
      if (s.unsent !== null) void send(cardId, { type: 'edit', id: noteId, text: s.unsent });
    };
  }, [cardId, noteId]);

  function flush(): void {
    const s = io.current;
    clearTimeout(s.timer);
    s.timer = undefined;
    if (s.unsent === null) return;
    const value = s.unsent;
    s.unsent = null;
    const seq = ++s.seq;
    void send(cardId, { type: 'edit', id: noteId, text: value }).then((ok) => {
      if (!ok) {
        // Mantém o rascunho na tela e avisa: nada some sem a pessoa saber.
        setFailed(true);
        return;
      }
      setFailed(false);
      if (io.current.seq === seq && io.current.unsent === null) setWaiting(false);
    });
  }

  function change(value: string): void {
    setDraft(value);
    setWaiting(true);
    const s = io.current;
    s.unsent = value;
    clearTimeout(s.timer);
    s.timer = setTimeout(flush, SAVE_DELAY_MS);
  }

  async function paste(): Promise<void> {
    const clip = (await readClipboardText()).replace(/\r\n/g, '\n');
    if (!clip) return;
    const el = area.current;
    const current = el?.value ?? text;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? start;
    const value = (current.slice(0, start) + clip + current.slice(end)).slice(0, MAX_NOTE_LENGTH);
    // Aplica o texto na hora, para o cursor ficar logo depois do que foi colado.
    flushSync(() => change(value));
    flush();
    const caret = Math.min(start + clip.length, value.length);
    el?.focus();
    el?.setSelectionRange(caret, caret);
  }

  async function copy(): Promise<void> {
    await copyText(area.current?.value ?? text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function remove(): Promise<void> {
    flush();
    const removed = await onDelete(area.current?.value ?? text);
    if (removed) {
      // Apagada: nada mais desta nota pode ser enviado (o envio a recriaria).
      const s = io.current;
      clearTimeout(s.timer);
      s.unsent = null;
    }
  }

  const actions = showActions ? (
    <>
      <CardButton label={copied ? 'Copiado' : 'Copiar a nota'} readOnly={readOnly} onClick={copy}>
        {copied ? <CheckIcon /> : <CopyIcon />}
      </CardButton>
      <CardButton label="Colar" readOnly={readOnly} onClick={paste}>
        <PasteIcon />
      </CardButton>
      <CardButton label="Apagar nota" readOnly={readOnly} disabled={!canDelete} onClick={remove}>
        <TrashIcon />
      </CardButton>
    </>
  ) : null;

  return (
    <div className="notes__editor">
      {readOnly ? (
        <div className={`notes__text notes__text--static${text ? '' : ' is-empty'}`}>
          {text || 'Escreva aqui…'}
        </div>
      ) : (
        <textarea
          ref={area}
          className="notes__text dg-scroll"
          data-interactive
          value={text}
          placeholder="Escreva aqui…"
          aria-label="Texto da nota"
          spellCheck={false}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(e) => change(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            flush();
            setFocused(false);
          }}
        />
      )}
      {(footerStart || actions || failed) && (
        <div className="notes__footer">
          {footerStart}
          {failed && <span className="notes__status is-error">Não foi possível salvar</span>}
          <span className="notes__footer-spacer" />
          {actions}
        </div>
      )}
    </div>
  );
}
