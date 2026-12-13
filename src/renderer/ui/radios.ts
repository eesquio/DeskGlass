import type { LiveState } from '@shared/live';
import type { RadioKind, RadioState } from '@shared/radios';
import { createLiveStore } from './liveStore';

/** Wi-Fi, Bluetooth e modo avião, vindos do principal. */
export const useRadios = createLiveStore<LiveState<RadioState>>(
  { status: 'idle', value: null },
  'radios:get',
  'radios:changed',
);

export const setRadio = (kind: RadioKind, on: boolean) =>
  window.deskglass.invoke('radios:set', kind, on);
