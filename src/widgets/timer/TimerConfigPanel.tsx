import { NumberField, Segmented, Toggle } from '@ui/controls';
import { mutateWidgetData } from '@ui/data';
import type { ConfigPanelProps } from '../types';
import type { TimerConfig } from './manifest';
import '@ui/panelList.css';

const MODES = [
  { value: 'cronometro', label: 'Cronômetro' },
  { value: 'timer', label: 'Timer' },
  { value: 'pomodoro', label: 'Pomodoro' },
] as const;

export function TimerConfigPanel({ cardId, config, onChange }: ConfigPanelProps<TimerConfig>) {
  const set = (change: Partial<TimerConfig>) => onChange({ ...config, ...change });
  const minutes = Math.floor(config.timerSeconds / 60);
  const seconds = config.timerSeconds % 60;
  const setDuration = (m: number, s: number) => set({ timerSeconds: Math.max(1, m * 60 + s) });

  return (
    <>
      <Segmented
        label="Modo"
        value={config.mode}
        options={MODES}
        onChange={(mode) => {
          if (mode === config.mode) return;
          // Trocar de modo começa do zero (um Pomodoro no meio não vira timer pela metade).
          void mutateWidgetData('timer', { cardId, op: { type: 'reset' } });
          set({ mode });
        }}
      />

      {config.mode === 'cronometro' && (
        <p className="dg-panel-hint">O cronômetro só conta o tempo: não avisa.</p>
      )}

      {config.mode === 'timer' && (
        <div className="dg-pform__pair">
          <NumberField
            label="Minutos"
            value={minutes}
            min={0}
            max={1440}
            suffix="min"
            onChange={(m) => setDuration(m, seconds)}
          />
          <NumberField
            label="Segundos"
            value={seconds}
            min={0}
            max={59}
            suffix="s"
            onChange={(s) => setDuration(minutes, s)}
          />
        </div>
      )}

      {config.mode === 'pomodoro' && (
        <>
          <div className="dg-pform__pair">
            <NumberField
              label="Foco"
              value={config.focusMinutes}
              min={1}
              max={180}
              suffix="min"
              onChange={(focusMinutes) => set({ focusMinutes })}
            />
            <NumberField
              label="Focos até a pausa longa"
              value={config.cyclesBeforeLong}
              min={2}
              max={12}
              onChange={(cyclesBeforeLong) => set({ cyclesBeforeLong })}
            />
            <NumberField
              label="Pausa curta"
              value={config.shortBreakMinutes}
              min={1}
              max={60}
              suffix="min"
              onChange={(shortBreakMinutes) => set({ shortBreakMinutes })}
            />
            <NumberField
              label="Pausa longa"
              value={config.longBreakMinutes}
              min={1}
              max={120}
              suffix="min"
              onChange={(longBreakMinutes) => set({ longBreakMinutes })}
            />
          </div>
          <Toggle
            label="Começar a próxima etapa sozinho"
            hint="Sem isso, cada etapa espera você tocar em iniciar."
            checked={config.autoStart}
            onChange={(autoStart) => set({ autoStart })}
          />
        </>
      )}

      {config.mode !== 'cronometro' && (
        <Toggle
          label="Aviso sonoro no fim"
          hint="Além da notificação do Windows, que aparece mesmo com os cards ocultos."
          checked={config.sound}
          onChange={(sound) => set({ sound })}
        />
      )}

      <p className="dg-panel-hint">
        O tempo é contado pelo relógio do Windows: continua certo se o DeskGlass fechar ou o PC
        suspender. Um fim que passou há mais de 10 minutos não gera aviso.
      </p>
    </>
  );
}
