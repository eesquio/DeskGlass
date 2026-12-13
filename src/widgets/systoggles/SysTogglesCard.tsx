import { useEffect, useState } from 'react';
import type { LiveState } from '@shared/live';
import type { RadioKind, RadioState } from '@shared/radios';
import { useCardContext } from '@ui/CardContext';
import { AirplaneIcon, BluetoothIcon, WifiIcon } from '@ui/icons';
import { setRadio, useRadios } from '@ui/radios';
import { openWindowsSettings } from '@ui/services';
import type { CardProps } from '../types';
import { tileFor, type Tile, type TileKind } from './logic';
import type { SysTogglesConfig } from './manifest';
import './systoggles.css';

const KINDS: TileKind[] = ['wifi', 'bluetooth', 'airplane'];
const ICONS = { wifi: WifiIcon, bluetooth: BluetoothIcon, airplane: AirplaneIcon };
const ARMED_MS = 3000;
/** A mensagem de erro some sozinha. */
const NOTE_MS = 10_000;

const SAMPLE: LiveState<RadioState> = {
  status: 'ok',
  value: {
    radios: [
      { kind: 'wifi', name: 'Wi-Fi', state: 'on' },
      { kind: 'bluetooth', name: 'Bluetooth', state: 'off' },
    ],
    airplane: false,
  },
};

interface Failure {
  kind: RadioKind;
  denied: boolean;
}

export function SysTogglesCard({ config, layout }: CardProps<SysTogglesConfig>) {
  const { win, preview } = useCardContext();
  const live = useRadios();
  const state = preview ? SAMPLE : live;
  const [busy, setBusy] = useState<ReadonlySet<TileKind>>(new Set());
  const [armed, setArmed] = useState<TileKind | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    if (!armed) return;
    const timer = win.setTimeout(() => setArmed(null), ARMED_MS);
    return () => win.clearTimeout(timer);
  }, [armed, win]);

  useEffect(() => {
    if (!failure) return;
    const timer = win.setTimeout(() => setFailure(null), NOTE_MS);
    return () => win.clearTimeout(timer);
  }, [failure, win]);

  const toggle = async (kind: RadioKind, on: boolean) => {
    setFailure(null);
    setBusy((prev) => new Set(prev).add(kind));
    try {
      const result = await setRadio(kind, on);
      if (!result.ok) setFailure({ kind, denied: result.reason === 'denied' });
    } catch {
      setFailure({ kind, denied: false });
    } finally {
      setBusy((prev) => new Set([...prev].filter((k) => k !== kind)));
    }
  };

  const click = (tile: Tile) => {
    if (tile.kind === 'airplane' || tile.action === 'open') return openWindowsSettings(tile.page);
    if (tile.on && config.confirmOff && armed !== tile.kind) return setArmed(tile.kind);
    setArmed(null);
    void toggle(tile.kind, !tile.on);
  };

  const tiles = KINDS.filter((kind) => config.show[kind]).map((kind) => tileFor(kind, state));

  return (
    <div className={`st st--${layout}`}>
      <div className="st-tiles">
        {tiles.map((tile) => {
          const Icon = ICONS[tile.kind];
          const waiting = busy.has(tile.kind);
          const asking = armed === tile.kind && tile.on;
          const status = waiting ? 'Aguarde…' : asking ? 'Desligar?' : tile.status;
          const className = `st-tile${tile.on ? ' is-on' : ''}${asking ? ' is-asking' : ''}`;
          const content = (
            <>
              <span className="st-tile__icon">
                <Icon />
              </span>
              <span className="st-tile__text">
                <span className="st-tile__label">{tile.label}</span>
                <span className="st-tile__status">{status}</span>
              </span>
            </>
          );
          if (preview) {
            return (
              <span key={tile.kind} className={className}>
                {content}
              </span>
            );
          }
          return (
            <button
              key={tile.kind}
              type="button"
              data-interactive
              className={className}
              title={[`${tile.label}: ${status}`, tile.hint].filter(Boolean).join('\n')}
              aria-label={`${tile.label}: ${status}`}
              aria-pressed={tile.action === 'toggle' ? tile.on : undefined}
              disabled={waiting || tile.action === 'none'}
              onClick={() => click(tile)}
            >
              {content}
            </button>
          );
        })}
        {tiles.length === 0 && <p className="st-note">Escolha os botões nas configurações.</p>}
      </div>
      {failure && (
        <p className="st-note">
          {failure.denied ? 'O Windows não deu permissão.' : 'O Windows não fez a troca.'}{' '}
          <button
            type="button"
            data-interactive
            onClick={() => openWindowsSettings(failure.denied ? 'radio-access' : failure.kind)}
          >
            Abrir no Windows
          </button>
        </p>
      )}
    </div>
  );
}
