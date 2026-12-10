import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { AddField } from '@ui/AddField';
import { CardCheckbox } from '@ui/CardCheckbox';
import { useCardContext } from '@ui/CardContext';
import { ConfirmButton } from '@ui/ConfirmButton';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { ChevronRightIcon, CloseIcon } from '@ui/icons';
import { InlineText } from '@ui/InlineText';
import type { PerCardDoc } from '../data';
import type { CardProps } from '../types';
import {
  MAX_TASK_LENGTH,
  emptyTasks,
  splitTasks,
  type Task,
  type TasksContent,
  type TasksOp,
} from './logic';
import type { TasksConfig } from './manifest';
import '@ui/cardControls.css';
import './tasks.css';

const DOMAIN = 'tasks';
const EMPTY = emptyTasks();

const SAMPLE: TasksContent = {
  tasks: [
    { id: 'a', text: 'Comprar ração do gato', done: false, doneAt: null },
    { id: 'b', text: 'Pagar a conta de luz', done: false, doneAt: null },
    { id: 'c', text: 'Marcar o dentista', done: false, doneAt: null },
    { id: 'd', text: 'Enviar o relatório mensal', done: true, doneAt: 1 },
    { id: 'e', text: 'Trocar a lâmpada da sala', done: true, doneAt: 1 },
  ],
  doneCollapsed: false,
};

type Send = (op: TasksOp) => void;

export function TasksCard({ config, layout }: CardProps<TasksConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<TasksContent>>(DOMAIN);
  const saved = doc?.cards[cardId];
  const readOnly = preview;
  const content = readOnly && !saved?.tasks.length ? SAMPLE : (saved ?? EMPTY);
  if (!readOnly && doc === null) return <div className="tasks" />;

  const send: Send = (op) => void mutateWidgetData(DOMAIN, { cardId, op });
  const { pending, done } = splitTasks(content);
  const collapsed = content.doneCollapsed;

  return (
    <div className={`tasks tasks--${layout}`}>
      {layout !== 'compacta' && (
        <header className="tasks__head">
          <span className="tasks__title">{config.title.trim() || 'Tarefas'}</span>
          <span className="tasks__count">
            {pending.length === 0 && done.length > 0
              ? 'Tudo feito'
              : `${pending.length} ${pending.length === 1 ? 'pendente' : 'pendentes'}`}
          </span>
        </header>
      )}
      <div className="tasks__scroll dg-scroll" data-interactive={readOnly ? undefined : true}>
        <TaskGroup base={content.tasks} tasks={pending} readOnly={readOnly} send={send} />
        {content.tasks.length === 0 && (
          <p className="tasks__empty">Nenhuma tarefa. Escreva abaixo para adicionar.</p>
        )}
        {done.length > 0 && (
          <>
            {readOnly ? (
              <span className="tasks__done-toggle">
                <ChevronRightIcon className="tasks__chevron is-open" />
                Concluídas ({done.length})
              </span>
            ) : (
              <button
                type="button"
                className="tasks__done-toggle"
                data-interactive
                aria-expanded={!collapsed}
                onClick={() => send({ type: 'collapse', collapsed: !collapsed })}
              >
                <ChevronRightIcon className={`tasks__chevron${collapsed ? '' : ' is-open'}`} />
                Concluídas ({done.length})
              </button>
            )}
            {!collapsed && (
              <TaskGroup base={content.tasks} tasks={done} readOnly={readOnly} send={send} />
            )}
          </>
        )}
      </div>
      <AddField
        placeholder="Nova tarefa"
        label="Adicionar tarefa"
        maxLength={MAX_TASK_LENGTH}
        readOnly={readOnly}
        onAdd={(text) =>
          send({ type: 'add', text, position: config.addPosition === 'topo' ? 'top' : 'bottom' })
        }
      />
    </div>
  );
}

interface DragState {
  id: string;
  from: number;
  over: number;
  startY: number;
  dy: number;
  /** Altura da linha arrastada: quanto as outras se deslocam para abrir espaço. */
  height: number;
  /** Centro vertical de cada linha no início do arraste. */
  mids: number[];
}

/**
 * Um grupo (pendentes ou concluídas) reordenável: arrastando pela alça ou com Alt+↑/↓.
 * A ordem nova aparece na hora e vale até o documento gravado chegar (`base` muda).
 */
function TaskGroup(props: { base: Task[]; tasks: Task[]; readOnly: boolean; send: Send }) {
  const { base, tasks, readOnly, send } = props;
  const rows = useRef(new Map<string, HTMLElement>());
  const [drag, setDrag] = useState<DragState | null>(null);
  const [optimistic, setOptimistic] = useState<{ base: Task[]; ids: string[] } | null>(null);

  const ordered =
    optimistic && optimistic.base === base
      ? optimistic.ids
          .map((id) => tasks.find((t) => t.id === id))
          .filter((t): t is Task => t !== undefined)
      : tasks;

  const move = (id: string, from: number, to: number) => {
    if (to < 0 || to >= ordered.length || to === from) return;
    const ids = ordered.map((t) => t.id);
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    setOptimistic({ base, ids });
    send({ type: 'move', id, to });
  };

  const startDrag = (e: PointerEvent<HTMLElement>, task: Task, index: number) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rects = ordered.map((t) => rows.current.get(t.id)?.getBoundingClientRect());
    const el = rows.current.get(task.id);
    // Espaço que a linha ocupa, com a margem (modelo Cartões).
    const margin = el
      ? parseFloat(el.ownerDocument.defaultView?.getComputedStyle(el).marginBottom ?? '0')
      : 0;
    const height = (rects[index]?.height ?? 0) + (margin || 0);
    setDrag({
      id: task.id,
      from: index,
      over: index,
      startY: e.clientY,
      dy: 0,
      height,
      mids: rects.map((r) => (r ? r.top + r.height / 2 : 0)),
    });
  };

  const dragMove = (e: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const center = (drag.mids[drag.from] ?? 0) + dy;
    let over = 0;
    drag.mids.forEach((mid, i) => {
      if (i !== drag.from && mid < center) over++;
    });
    setDrag({ ...drag, dy, over });
  };

  const endDrag = () => {
    if (drag) move(drag.id, drag.from, drag.over);
    setDrag(null);
  };

  const shift = (index: number): CSSProperties | undefined => {
    if (!drag) return undefined;
    if (index === drag.from) {
      return { transform: `translateY(${drag.dy}px)`, zIndex: 2, transition: 'none' };
    }
    if (drag.from < drag.over && index > drag.from && index <= drag.over) {
      return { transform: `translateY(${-drag.height}px)` };
    }
    if (drag.from > drag.over && index >= drag.over && index < drag.from) {
      return { transform: `translateY(${drag.height}px)` };
    }
    return undefined;
  };

  const onKeyDown = (e: KeyboardEvent, task: Task, index: number) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    move(task.id, index, index + (e.key === 'ArrowUp' ? -1 : 1));
  };

  if (ordered.length === 0) return null;
  return (
    <ul className="tasks__list">
      {ordered.map((task, index) => (
        <li
          key={task.id}
          ref={(el) => {
            if (el) rows.current.set(task.id, el);
            else rows.current.delete(task.id);
          }}
          className={`tasks__row${task.done ? ' is-done' : ''}${drag?.id === task.id ? ' is-dragging' : ''}`}
          style={shift(index)}
          onKeyDown={readOnly ? undefined : (e) => onKeyDown(e, task, index)}
        >
          {readOnly || ordered.length < 2 ? (
            // Mesmo espaço da alça, para as caixas ficarem alinhadas entre os grupos.
            <span className="tasks__handle is-idle" aria-hidden="true" />
          ) : (
            <span
              className="tasks__handle"
              data-interactive
              title="Arraste para reordenar (ou Alt+↑ e Alt+↓)"
              onPointerDown={(e) => startDrag(e, task, index)}
              onPointerMove={dragMove}
              onPointerUp={endDrag}
              onPointerCancel={() => setDrag(null)}
            >
              <svg viewBox="0 0 8 14" aria-hidden="true">
                <circle cx="2" cy="2" r="1.2" />
                <circle cx="6" cy="2" r="1.2" />
                <circle cx="2" cy="7" r="1.2" />
                <circle cx="6" cy="7" r="1.2" />
                <circle cx="2" cy="12" r="1.2" />
                <circle cx="6" cy="12" r="1.2" />
              </svg>
            </span>
          )}
          <CardCheckbox
            checked={task.done}
            label={task.text}
            readOnly={readOnly}
            onChange={(checked) => send({ type: 'toggle', id: task.id, done: checked })}
          />
          <InlineText
            className="tasks__text"
            text={task.text}
            maxLength={MAX_TASK_LENGTH}
            readOnly={readOnly}
            label="Editar tarefa"
            onSave={(text) => send({ type: 'edit', id: task.id, text })}
          />
          {!readOnly && (
            <ConfirmButton
              className="dg-cbtn tasks__delete"
              label="Excluir tarefa"
              onConfirm={() => send({ type: 'remove', id: task.id })}
            >
              <CloseIcon />
            </ConfirmButton>
          )}
        </li>
      ))}
    </ul>
  );
}
