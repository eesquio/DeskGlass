import { z } from 'zod';
import type { DataContext } from '../data';

export const MAX_TASK_LENGTH = 200;
/** Limite generoso, só para um arquivo corrompido não travar o card. */
export const MAX_TASKS = 500;

const taskId = z.string().min(1).max(64);
const taskText = z.string().max(MAX_TASK_LENGTH);

export const taskSchema = z.object({
  id: taskId,
  text: taskText,
  done: z.boolean(),
  doneAt: z.number().nullable(),
});
export type Task = z.infer<typeof taskSchema>;

/** Ordem canônica: pendentes primeiro (na ordem do usuário), depois concluídas (recentes antes). */
export const tasksContentSchema = z.object({
  tasks: z.array(taskSchema).max(MAX_TASKS),
  doneCollapsed: z.boolean(),
});
export type TasksContent = z.infer<typeof tasksContentSchema>;

export const tasksOpSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add'), text: taskText, position: z.enum(['top', 'bottom']) }),
  z.object({ type: z.literal('edit'), id: taskId, text: taskText }),
  z.object({ type: z.literal('toggle'), id: taskId, done: z.boolean() }),
  z.object({ type: z.literal('remove'), id: taskId }),
  /** `to` é a posição dentro do grupo da tarefa (pendentes ou concluídas). */
  z.object({ type: z.literal('move'), id: taskId, to: z.number().int().min(0) }),
  z.object({ type: z.literal('collapse'), collapsed: z.boolean() }),
]);
export type TasksOp = z.infer<typeof tasksOpSchema>;

export function emptyTasks(): TasksContent {
  return { tasks: [], doneCollapsed: false };
}

export function splitTasks(content: TasksContent): { pending: Task[]; done: Task[] } {
  return {
    pending: content.tasks.filter((t) => !t.done),
    done: content.tasks.filter((t) => t.done),
  };
}

function withTasks(content: TasksContent, pending: Task[], done: Task[]): TasksContent {
  return { ...content, tasks: [...pending, ...done] };
}

export function applyTasksOp(content: TasksContent, op: TasksOp, ctx: DataContext): TasksContent {
  const { pending, done } = splitTasks(content);
  switch (op.type) {
    case 'add': {
      const text = op.text.trim();
      if (!text || content.tasks.length >= MAX_TASKS) return content;
      const created: Task = { id: ctx.newId(), text, done: false, doneAt: null };
      const nextPending = op.position === 'top' ? [created, ...pending] : [...pending, created];
      return withTasks(content, nextPending, done);
    }
    case 'edit': {
      const text = op.text.trim();
      const current = content.tasks.find((t) => t.id === op.id);
      if (!current || !text || current.text === text) return content;
      return { ...content, tasks: content.tasks.map((t) => (t.id === op.id ? { ...t, text } : t)) };
    }
    case 'toggle': {
      const current = content.tasks.find((t) => t.id === op.id);
      if (!current || current.done === op.done) return content;
      if (op.done) {
        const finished = { ...current, done: true, doneAt: ctx.now };
        return withTasks(content, without(pending, op.id), [finished, ...done]);
      }
      const reopened = { ...current, done: false, doneAt: null };
      return withTasks(content, [...pending, reopened], without(done, op.id));
    }
    case 'remove':
      if (!content.tasks.some((t) => t.id === op.id)) return content;
      return { ...content, tasks: without(content.tasks, op.id) };
    case 'move': {
      const current = content.tasks.find((t) => t.id === op.id);
      if (!current) return content;
      const group = current.done ? done : pending;
      const from = group.indexOf(current);
      const to = Math.min(op.to, group.length - 1);
      if (from === to) return content;
      const reordered = without(group, op.id);
      reordered.splice(to, 0, current);
      return current.done
        ? withTasks(content, pending, reordered)
        : withTasks(content, reordered, done);
    }
    case 'collapse':
      if (content.doneCollapsed === op.collapsed) return content;
      return { ...content, doneCollapsed: op.collapsed };
  }
}

function without(tasks: readonly Task[], id: string): Task[] {
  return tasks.filter((t) => t.id !== id);
}

export function describeTasks(content: TasksContent): string | null {
  const count = content.tasks.length;
  if (count === 0) return null;
  return count === 1 ? '1 tarefa' : `${count} tarefas`;
}
