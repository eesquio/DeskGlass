import { Toggle } from '@ui/controls';
import { openWindowsSettings } from '@ui/services';
import type { ConfigPanelProps } from '../types';
import type { VolumeConfig } from './manifest';
import '@ui/panelList.css';

export function VolumeConfigPanel({ config, layout, onChange }: ConfigPanelProps<VolumeConfig>) {
  const set = (change: Partial<VolumeConfig>) => onChange({ ...config, ...change });
  return (
    <>
      {layout !== 'geral' && (
        <>
          <Toggle
            label="Só programas tocando agora"
            hint="Desligado, mostra também os que estão com áudio aberto, mas em pausa."
            checked={config.onlyPlaying}
            onChange={(onlyPlaying) => set({ onlyPlaying })}
          />
          <Toggle
            label="Sons do sistema"
            checked={config.showSystemSounds}
            onChange={(showSystemSounds) => set({ showSystemSounds })}
          />
        </>
      )}
      <p className="dg-panel-hint">
        Trocar a saída no card muda onde tocam música, vídeos e jogos. A saída usada em chamadas é
        uma escolha separada, nas configurações de som do Windows.
      </p>
      <div className="dg-pform__buttons">
        <button type="button" className="dg-btn" onClick={() => openWindowsSettings('sound')}>
          Som do Windows…
        </button>
        <button
          type="button"
          className="dg-btn"
          onClick={() => openWindowsSettings('volume-mixer')}
        >
          Mixer de volume…
        </button>
      </div>
    </>
  );
}
