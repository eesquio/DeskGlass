/** Rádios do PC (Wi-Fi e Bluetooth) e o modo avião. */
export type RadioKind = 'wifi' | 'bluetooth';

export interface Radio {
  kind: RadioKind;
  name: string;
  /** 'disabled' = desligado por fora do Windows (chave física, BIOS, Gerenciador de Dispositivos). */
  state: 'on' | 'off' | 'disabled' | 'unknown';
}

export interface RadioState {
  radios: Radio[];
  /** null quando o Windows não informa. */
  airplane: boolean | null;
}

export type RadioResult = { ok: true } | { ok: false; reason: 'denied' | 'not-found' | 'failed' };
