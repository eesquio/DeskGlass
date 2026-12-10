import { describe, expect, it } from 'vitest';
import {
  MAX_TASK_LENGTH,
  applyTasksOp,
  describeTasks,
  emptyTasks,
  splitTasks,
  tasksOpSchema,
  type Task,
  type TasksContent,
} from './logic';

let n = 0;
const ctx = { now: 5000, newId: () => `id${++n}` };
const task = (id: string, done = false): Task => ({
  id,
  text: `tarefa ${id}`,
  done,
  doneAt: done ? 1 : null,
});
const content = (...tasks: Task[]): TasksContent => ({ tasks, doneCollapsed: false });
const ids = (c: TasksContent) => c.tasks.map((t) => t.id);

describe('applyTasksOp', () => {
  it('adicionar: texto aparado, vazio ignorado, entra no fim das pendentes (ou no topo)', () => {
    n = 0;
    const start = content(task('a'), task('x', true));
    const bottom = applyTasksOp(
      start,
      { type: 'add', text: '  Pagar a luz ', position: 'bottom' },
      ctx,
    );
    expect(ids(bottom)).toEqual(['a', 'id1', 'x']);
    expect(bottom.tasks[1]).toEqual({ id: 'id1', text: 'Pagar a luz', done: false, doneAt: null });
    const top = applyTasksOp(start, { type: 'add', text: 'Primeiro', position: 'top' }, ctx);
    expect(ids(top)).toEqual(['id2', 'a', 'x']);
    expect(applyTasksOp(start, { type: 'add', text: '   ', position: 'bottom' }, ctx)).toBe(start);
  });

  it('editar: aparado; vazio ou igual não muda nada', () => {
    const start = content(task('a'));
    const next = applyTasksOp(start, { type: 'edit', id: 'a', text: ' novo ' }, ctx);
    expect(next.tasks[0]!.text).toBe('novo');
    expect(applyTasksOp(next, { type: 'edit', id: 'a', text: 'novo' }, ctx)).toBe(next);
    expect(applyTasksOp(next, { type: 'edit', id: 'a', text: '  ' }, ctx)).toBe(next);
    expect(applyTasksOp(next, { type: 'edit', id: 'z', text: 'x' }, ctx)).toBe(next);
  });

  it('concluir leva ao topo das concluídas; desmarcar volta ao fim das pendentes', () => {
    const start = content(task('a'), task('b'), task('x', true));
    const done = applyTasksOp(start, { type: 'toggle', id: 'a', done: true }, ctx);
    expect(ids(done)).toEqual(['b', 'a', 'x']);
    expect(done.tasks[1]).toMatchObject({ done: true, doneAt: 5000 });
    const undone = applyTasksOp(done, { type: 'toggle', id: 'x', done: false }, ctx);
    expect(ids(undone)).toEqual(['b', 'x', 'a']);
    expect(undone.tasks[1]).toMatchObject({ done: false, doneAt: null });
    expect(applyTasksOp(undone, { type: 'toggle', id: 'b', done: false }, ctx)).toBe(undone);
  });

  it('mover reordena dentro do mesmo grupo, com o destino limitado ao grupo', () => {
    const start = content(task('a'), task('b'), task('c'), task('x', true), task('y', true));
    expect(ids(applyTasksOp(start, { type: 'move', id: 'c', to: 0 }, ctx))).toEqual([
      'c',
      'a',
      'b',
      'x',
      'y',
    ]);
    expect(ids(applyTasksOp(start, { type: 'move', id: 'a', to: 99 }, ctx))).toEqual([
      'b',
      'c',
      'a',
      'x',
      'y',
    ]);
    expect(ids(applyTasksOp(start, { type: 'move', id: 'y', to: 0 }, ctx))).toEqual([
      'a',
      'b',
      'c',
      'y',
      'x',
    ]);
    expect(applyTasksOp(start, { type: 'move', id: 'b', to: 1 }, ctx)).toBe(start);
    expect(applyTasksOp(start, { type: 'move', id: 'z', to: 0 }, ctx)).toBe(start);
  });

  it('excluir e recolher', () => {
    const start = content(task('a'), task('b'));
    expect(ids(applyTasksOp(start, { type: 'remove', id: 'a' }, ctx))).toEqual(['b']);
    expect(applyTasksOp(start, { type: 'remove', id: 'z' }, ctx)).toBe(start);
    const collapsed = applyTasksOp(start, { type: 'collapse', collapsed: true }, ctx);
    expect(collapsed.doneCollapsed).toBe(true);
    expect(applyTasksOp(collapsed, { type: 'collapse', collapsed: true }, ctx)).toBe(collapsed);
  });
});

describe('tasksOpSchema / splitTasks / describeTasks', () => {
  it('limita o texto a 200 caracteres', () => {
    const op = (text: string) => ({ type: 'add', text, position: 'bottom' });
    expect(tasksOpSchema.safeParse(op('x'.repeat(MAX_TASK_LENGTH))).success).toBe(true);
    expect(tasksOpSchema.safeParse(op('x'.repeat(MAX_TASK_LENGTH + 1))).success).toBe(false);
  });

  it('separa pendentes e concluídas', () => {
    const { pending, done } = splitTasks(content(task('a'), task('x', true), task('b')));
    expect(pending.map((t) => t.id)).toEqual(['a', 'b']);
    expect(done.map((t) => t.id)).toEqual(['x']);
  });

  it('descrição para a confirmação de remover o card', () => {
    expect(describeTasks(emptyTasks())).toBeNull();
    expect(describeTasks(content(task('a')))).toBe('1 tarefa');
    expect(describeTasks(content(task('a'), task('b', true)))).toBe('2 tarefas');
  });
});
