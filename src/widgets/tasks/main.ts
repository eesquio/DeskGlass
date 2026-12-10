import { definePerCardDomain } from '../data';
import {
  applyTasksOp,
  describeTasks,
  emptyTasks,
  tasksContentSchema,
  tasksOpSchema,
} from './logic';

/** `data/tasks.json`: as tarefas de cada card. */
export const dataDomain = definePerCardDomain({
  id: 'tasks',
  version: 1,
  content: tasksContentSchema,
  emptyContent: emptyTasks,
  op: tasksOpSchema,
  apply: applyTasksOp,
  describe: describeTasks,
});
