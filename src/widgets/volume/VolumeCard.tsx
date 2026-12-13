import { useEffect, useState } from 'react';
import type { AudioApp, AudioChange, AudioLevel, AudioResult, AudioState } from '@shared/audio';
import type { LiveState } from '@shared/live';
import { setAppAudio, setAudioDevice, setMasterAudio, useAudio } from '@ui/audio';
import { CardButton } from '@ui/CardButton';
import { useCardContext } from '@ui/CardContext';
import { ChevronDownIcon, SpeakerIcon, SpeakerMutedIcon } from '@ui/icons';
import { openWindowsSettings, shortcutIcon } from '@ui/services';
import type { CardProps } from '../types';
import type { VolumeConfig } from './manifest';
import { VolumeSlider } from './VolumeSlider';
import '@ui/cardControls.css';
import './volume.css';

/** A mensagem de erro some sozinha. */
const NOTE_MS = 10_000;

const app = (name: string, volume: number, change: Partial<AudioApp> = {}): AudioApp => ({
  key: name,
  name,
  path: null,
  active: true,
  system: false,
  volume,
  muted: false,
  ...change,
});

const SAMPLE: LiveState<AudioState> = {
  status: 'ok',
  value: {
    devices: [{ id: '1', name: 'Alto-falantes', isDefault: true }],
    master: { volume: 0.7, muted: false },
    apps: [
      app('Jogo', 0.45),
      app('Música', 0.8),
      app('Navegador', 0.6, { muted: true }),
      app('Sons do sistema', 0.5, { system: true, active: false }),
    ],
  },
};

function AppIcon({ item }: { item: AudioApp }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!item.path) return;
    let alive = true;
    void shortcutIcon(item.path).then((icon) => alive && setSrc(icon));
    return () => {
      alive = false;
    };
  }, [item.path]);
  if (src) return <img className="vol-icon" src={src} alt="" draggable={false} />;
  return (
    <span className="vol-icon vol-icon--letter" aria-hidden>
      {item.system ? <SpeakerIcon /> : item.name.charAt(0).toUpperCase()}
    </span>
  );
}

function Level(props: { name: string; level: AudioLevel; onChange(change: AudioChange): void }) {
  const { preview } = useCardContext();
  const { level, name, onChange } = props;
  return (
    <div className="vol-level">
      <CardButton
        label={level.muted ? `Tirar ${name} do mudo` : `Deixar ${name} mudo`}
        className={`dg-cbtn${level.muted ? ' vol-muted' : ''}`}
        readOnly={preview}
        onClick={() => onChange({ muted: !level.muted })}
      >
        {level.muted ? <SpeakerMutedIcon /> : <SpeakerIcon />}
      </CardButton>
      <VolumeSlider
        label={`Volume: ${name}`}
        value={level.volume}
        muted={level.muted}
        // Mexer no volume tira do mudo, como no Windows.
        onChange={(volume) => onChange(level.muted ? { volume, muted: false } : { volume })}
      />
    </div>
  );
}

function Output(props: { audio: AudioState; onPick(id: string): void }) {
  const { preview } = useCardContext();
  const [open, setOpen] = useState(false);
  const current = props.audio.devices.find((d) => d.isDefault);
  const name = current?.name ?? 'Nenhuma saída de áudio';
  if (preview) return <span className="vol-output__current">{name}</span>;
  return (
    <div className="vol-output">
      <button
        type="button"
        data-interactive
        className="vol-output__current"
        aria-expanded={open}
        title={`Saída de áudio: ${name}`}
        onClick={() => setOpen(!open)}
      >
        <span>{name}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <ul className="vol-output__list">
          {props.audio.devices.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                data-interactive
                aria-pressed={d.isDefault}
                onClick={() => {
                  setOpen(false);
                  if (!d.isDefault) props.onPick(d.id);
                }}
              >
                {d.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function VolumeCard({ config, layout }: CardProps<VolumeConfig>) {
  const { win, preview } = useCardContext();
  const live = useAudio();
  const { status, value: audio } = preview ? SAMPLE : live;
  const [failed, setFailed] = useState<'volume' | 'device' | null>(null);

  useEffect(() => {
    if (!failed) return;
    const timer = win.setTimeout(() => setFailed(null), NOTE_MS);
    return () => win.clearTimeout(timer);
  }, [failed, win]);

  if (!audio) {
    return (
      <div className="vol">
        <p className="vol-empty">
          {status === 'unavailable' ? 'Controle de áudio indisponível' : 'Lendo…'}
        </p>
      </div>
    );
  }

  const track = (kind: 'volume' | 'device', result: Promise<AudioResult>) => {
    // "Não encontrado" (programa fechou, saída desligou) já aparece na própria lista.
    void result
      .then((r) => setFailed(r.ok || r.reason === 'not-found' ? null : kind))
      .catch(() => setFailed(kind));
  };
  const apps = audio.apps.filter(
    (a) => (config.showSystemSounds || !a.system) && (!config.onlyPlaying || a.active),
  );

  return (
    <div className={`vol vol--${layout}${status === 'unavailable' ? ' is-stale' : ''}`}>
      {layout !== 'programas' && (
        <section className="vol-master">
          <Output audio={audio} onPick={(id) => track('device', setAudioDevice(id))} />
          {audio.master && (
            <Level
              name="volume geral"
              level={audio.master}
              onChange={(change) => track('volume', setMasterAudio(change))}
            />
          )}
        </section>
      )}
      {layout !== 'geral' && (
        <ul className="vol-apps dg-scroll">
          {apps.map((item) => (
            <li key={item.key} className={item.active ? 'is-playing' : ''}>
              <AppIcon item={item} />
              <div className="vol-app">
                <span className="vol-app__name" title={item.name}>
                  {item.name}
                </span>
                <Level
                  name={item.name}
                  level={item}
                  onChange={(change) => track('volume', setAppAudio(item.key, change))}
                />
              </div>
            </li>
          ))}
          {apps.length === 0 && (
            <li className="vol-empty">
              {config.onlyPlaying ? 'Nada tocando agora' : 'Nenhum programa com áudio aberto'}
            </li>
          )}
        </ul>
      )}
      {status === 'unavailable' && (
        <p className="vol-note">Leitura interrompida; tentando de novo…</p>
      )}
      {failed && (
        <p className="vol-note">
          {failed === 'device' ? 'O Windows não trocou a saída.' : 'O Windows não mudou o volume.'}{' '}
          <button
            type="button"
            data-interactive
            onClick={() => openWindowsSettings(failed === 'device' ? 'sound' : 'volume-mixer')}
          >
            Abrir no Windows
          </button>
        </p>
      )}
    </div>
  );
}
