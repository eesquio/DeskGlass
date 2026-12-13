import type { AudioChange, AudioState } from '@shared/audio';
import type { LiveState } from '@shared/live';
import { createLiveStore } from './liveStore';

const api = window.deskglass;

/** Saídas, volume geral e programas com áudio, vindos do principal. */
export const useAudio = createLiveStore<LiveState<AudioState>>(
  { status: 'idle', value: null },
  'audio:get',
  'audio:changed',
);

export const setMasterAudio = (change: AudioChange) => api.invoke('audio:set-master', change);
export const setAppAudio = (key: string, change: AudioChange) =>
  api.invoke('audio:set-app', key, change);
export const setAudioDevice = (id: string) => api.invoke('audio:set-device', id);
