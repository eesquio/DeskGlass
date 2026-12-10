import { definePerCardDomain } from '../data';
import {
  applyNotesOp,
  describeNotes,
  emptyNotes,
  notesContentSchema,
  notesOpSchema,
} from './logic';

/** `data/notes.json`: as notas de cada card. */
export const dataDomain = definePerCardDomain({
  id: 'notes',
  version: 1,
  content: notesContentSchema,
  emptyContent: emptyNotes,
  op: notesOpSchema,
  apply: applyNotesOp,
  describe: describeNotes,
});
