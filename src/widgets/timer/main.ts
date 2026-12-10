import type { CardInstance } from '@shared/config';
import { definePerCardDomain } from '../data';
import {
  applyTimerOp,
  emptyTimer,
  fireTimer,
  timerAlerts,
  timerOpSchema,
  timerStateSchema,
} from './logic';
import { manifest, timerConfigSchema, type TimerConfig } from './manifest';

/** Configuração do card validada; o que faltar ou estiver inválido fica no padrão. */
function configOf(card: CardInstance): TimerConfig {
  const parsed = timerConfigSchema.safeParse({ ...manifest.defaultConfig, ...card.config });
  return parsed.success ? parsed.data : manifest.defaultConfig;
}

/**
 * `data/timer.json`: o estado de cada card (rodando, pausado...). O fim de um timer ou de uma
 * etapa do Pomodoro vira aviso do agendador, que avisa mesmo com os cards ocultos.
 */
export const dataDomain = definePerCardDomain({
  id: 'timer',
  version: 1,
  content: timerStateSchema,
  emptyContent: emptyTimer,
  op: timerOpSchema,
  apply: applyTimerOp,
  // Estado de cronômetro não é conteúdo do usuário: remover o card não precisa listá-lo.
  describe: () => null,
  alerts: (state, card) => timerAlerts(state, configOf(card)),
  fire: (state, key, firedAt, card) => fireTimer(state, key, firedAt, configOf(card)),
});
