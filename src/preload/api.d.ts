import type { DeskglassApi } from '@shared/ipc';

declare global {
  interface Window {
    deskglass: DeskglassApi;
  }
}
