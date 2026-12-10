import { definePerCardDomain } from '../data';
import {
  applyCountdownOp,
  countdownContentSchema,
  countdownOpSchema,
  describeCountdown,
  emptyCountdown,
} from './logic';

/** `data/countdown.json`: os eventos de cada card. */
export const dataDomain = definePerCardDomain({
  id: 'countdown',
  version: 1,
  content: countdownContentSchema,
  emptyContent: emptyCountdown,
  op: countdownOpSchema,
  apply: applyCountdownOp,
  describe: describeCountdown,
});
