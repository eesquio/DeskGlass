import type { HardwareState } from '@shared/hardware';
import type { LiveState } from '@shared/live';
import { createLiveStore } from './liveStore';

/** CPU, GPU e memória, vindos do principal. */
export const useHardware = createLiveStore<LiveState<HardwareState>>(
  { status: 'idle', value: null },
  'hardware:get',
  'hardware:changed',
);
