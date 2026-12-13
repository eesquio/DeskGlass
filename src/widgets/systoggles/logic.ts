import type { LiveState } from '@shared/live';
import type { RadioKind, RadioState } from '@shared/radios';
import type { SettingsPage } from '@shared/settingsPages';

export type TileKind = RadioKind | 'airplane';

export interface Tile {
  kind: TileKind;
  label: string;
  status: string;
  on: boolean;
  /** 'toggle' troca pelo app; 'open' abre a página do Windows; 'none' ainda lendo. */
  action: 'toggle' | 'open' | 'none';
  page: SettingsPage;
  /** Por que o card não troca sozinho (vazio quando troca). */
  hint: string;
}

const LABELS: Record<TileKind, string> = {
  wifi: 'Wi-Fi',
  bluetooth: 'Bluetooth',
  airplane: 'Modo avião',
};

const ASK_WINDOWS = 'Ver no Windows';

export function tileFor(kind: TileKind, live: LiveState<RadioState>): Tile {
  const tile = (change: Partial<Tile>): Tile => ({
    kind,
    label: LABELS[kind],
    status: '',
    on: false,
    action: 'open',
    page: kind,
    hint: '',
    ...change,
  });

  if (live.status === 'unavailable') {
    return tile({
      status: ASK_WINDOWS,
      hint: 'Não foi possível ler o estado agora. O clique abre a página do Windows.',
    });
  }
  if (!live.value) return tile({ status: 'Lendo…', action: 'none' });

  if (kind === 'airplane') {
    const { airplane } = live.value;
    return tile({
      status: airplane === null ? ASK_WINDOWS : airplane ? 'Ligado' : 'Desligado',
      on: airplane === true,
      hint: 'O Windows não deixa outros programas trocarem o modo avião. O clique abre a página dele.',
    });
  }

  const states = live.value.radios.filter((r) => r.kind === kind).map((r) => r.state);
  if (states.includes('on')) return tile({ status: 'Ligado', on: true, action: 'toggle' });
  if (states.includes('off')) return tile({ status: 'Desligado', action: 'toggle' });
  if (states.includes('disabled')) {
    return tile({
      status: 'Bloqueado',
      hint: 'Desligado fora do Windows: por uma chave do PC, pela BIOS ou no Gerenciador de Dispositivos.',
    });
  }
  if (states.length === 0) {
    return tile({
      status: 'Sem adaptador',
      hint: `O Windows não encontrou um adaptador ${LABELS[kind]} neste PC.`,
    });
  }
  return tile({
    status: ASK_WINDOWS,
    hint: 'O Windows não informou o estado. O clique abre a página dele.',
  });
}
