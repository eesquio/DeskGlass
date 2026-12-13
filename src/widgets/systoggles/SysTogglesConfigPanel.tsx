import { Toggle } from '@ui/controls';
import { openWindowsSettings } from '@ui/services';
import type { ConfigPanelProps } from '../types';
import type { SysTogglesConfig } from './manifest';
import type { TileKind } from './logic';
import '@ui/panelList.css';

const KINDS: { kind: TileKind; label: string }[] = [
  { kind: 'wifi', label: 'Wi-Fi' },
  { kind: 'bluetooth', label: 'Bluetooth' },
  { kind: 'airplane', label: 'Modo avião' },
];

export function SysTogglesConfigPanel({ config, onChange }: ConfigPanelProps<SysTogglesConfig>) {
  return (
    <>
      <section className="dg-plist" aria-label="Botões do card">
        <div className="dg-plist__head">
          <h3>Botões do card</h3>
        </div>
        {KINDS.map(({ kind, label }) => (
          <Toggle
            key={kind}
            label={label}
            checked={config.show[kind]}
            onChange={(on) => onChange({ ...config, show: { ...config.show, [kind]: on } })}
          />
        ))}
      </section>
      <Toggle
        label="Pedir um segundo clique para desligar"
        hint="Desligar o Bluetooth para na hora teclados, mouses e fones ligados por ele."
        checked={config.confirmOff}
        onChange={(confirmOff) => onChange({ ...config, confirmOff })}
      />
      <p className="dg-panel-hint">
        O Windows não deixa outros programas trocarem o modo avião: o botão mostra o estado e abre a
        página dele. Se o Windows recusar a troca do Wi-Fi ou do Bluetooth, confira a permissão de
        rádios.
      </p>
      <div className="dg-pform__buttons">
        <button type="button" className="dg-btn" onClick={() => openWindowsSettings('airplane')}>
          Modo avião no Windows…
        </button>
        <button
          type="button"
          className="dg-btn"
          onClick={() => openWindowsSettings('radio-access')}
        >
          Permissão de rádios…
        </button>
      </div>
    </>
  );
}
