import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { mutateWidgetData, useWidgetData } from '@ui/data';
import { PauseIcon, PlayIcon, ResetIcon, SkipIcon } from '@ui/icons';
import { useNow } from '@ui/useNow';
import type { PerCardDoc } from '../data';
import type { CardProps } from '../types';
import {
  emptyTimer,
  formatClock,
  phaseDurationMs,
  timerView,
  type Phase,
  type TimerOp,
  type TimerState,
  type TimerView,
} from './logic';
import type { TimerConfig } from './manifest';
import '@ui/cardControls.css';
import './timer.css';

const DOMAIN = 'timer';
const EMPTY = emptyTimer();
/** Galeria: pausado com um quarto do tempo (cronômetro: 6:18), na duração configurada. */
function sample(config: TimerConfig): TimerState {
  const quarter = Math.floor(phaseDurationMs(config, 'focus') / 4000) * 1000;
  return {
    status: 'paused',
    startedAt: null,
    elapsedMs: config.mode === 'cronometro' ? 378_000 : quarter,
    phase: 'focus',
    cycle: 1,
  };
}

const PHASE_NAMES: Record<Phase, string> = {
  focus: 'Foco',
  short: 'Pausa curta',
  long: 'Pausa longa',
};

function label(config: TimerConfig, view: TimerView): string {
  if (config.mode === 'cronometro') return 'Cronômetro';
  if (config.mode === 'timer') return view.status === 'done' ? 'Tempo esgotado' : 'Timer';
  return PHASE_NAMES[view.phase];
}

export function TimerCard({ config, layout }: CardProps<TimerConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<TimerState>>(DOMAIN);
  const readOnly = preview;
  const state = readOnly ? sample(config) : (doc?.cards[cardId] ?? EMPTY);
  const running = state.status === 'running';
  // Tique por segundo só enquanto roda (o ticker é compartilhado entre os cards).
  const now = useNow(running ? 'second' : 'minute').getTime();
  const view = timerView(state, config, now);
  const send = (op: TimerOp) => void mutateWidgetData(DOMAIN, { cardId, op });

  const countdown = config.mode !== 'cronometro';
  const clock = formatClock(view.displayMs, countdown);
  const pristine =
    state.status === 'idle' &&
    state.elapsedMs === 0 &&
    state.cycle === 0 &&
    state.phase === 'focus';
  const primary = running
    ? { label: 'Pausar', icon: <PauseIcon />, op: { type: 'pause' } as const }
    : {
        label:
          state.status === 'done'
            ? 'Recomeçar'
            : state.status === 'paused'
              ? 'Continuar'
              : 'Iniciar',
        icon: <PlayIcon />,
        op: { type: 'start' } as const,
      };

  const controls = (
    <div className="timer__controls">
      <CardButton
        label="Zerar"
        readOnly={readOnly}
        disabled={pristine}
        className="dg-cbtn timer__btn"
        onClick={() => send({ type: 'reset' })}
      >
        <ResetIcon />
      </CardButton>
      <CardButton
        label={primary.label}
        readOnly={readOnly}
        className="dg-cbtn timer__btn timer__btn--main"
        onClick={() => send(primary.op)}
      >
        {primary.icon}
      </CardButton>
      {config.mode === 'pomodoro' && (
        <CardButton
          label="Pular etapa"
          readOnly={readOnly}
          className="dg-cbtn timer__btn"
          onClick={() => send({ type: 'skip', cyclesBeforeLong: config.cyclesBeforeLong })}
        >
          <SkipIcon />
        </CardButton>
      )}
    </div>
  );

  const head = (
    <div className="timer__label">
      <span className={`timer__phase is-${view.phase}${view.status === 'done' ? ' is-done' : ''}`}>
        {label(config, view)}
      </span>
      {view.cycleLabel && <span className="timer__cycle">{view.cycleLabel}</span>}
    </div>
  );

  if (layout === 'anel') {
    // Cronômetro: o anel dá uma volta por minuto; nos outros, mostra o que falta.
    const fraction = countdown ? 1 - view.progress : (view.displayMs % 60_000) / 60_000;
    const r = 44;
    const length = 2 * Math.PI * r;
    return (
      <div className={`timer timer--anel is-${state.status}`}>
        <div className="timer__ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="timer__track" cx="50" cy="50" r={r} />
            <circle
              className="timer__arc"
              cx="50"
              cy="50"
              r={r}
              strokeDasharray={length}
              strokeDashoffset={length * (1 - fraction)}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className="timer__center">
            {head}
            <span className="timer__clock">{clock}</span>
          </div>
        </div>
        {controls}
      </div>
    );
  }

  return (
    <div className={`timer timer--digital is-${state.status}`}>
      {head}
      <span className="timer__clock">{clock}</span>
      {countdown && (
        <div className="timer__bar" aria-hidden="true">
          <span style={{ width: `${view.progress * 100}%` }} />
        </div>
      )}
      {controls}
    </div>
  );
}
