import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import { EVENT_CHANNELS, INVOKE_CHANNELS, SEND_CHANNELS, type DeskglassApi } from '@shared/ipc';

// Só os canais declarados em shared/ipc.ts passam pela ponte.
const allowed = (list: readonly string[], channel: string) => {
  if (!list.includes(channel)) throw new Error(`Canal IPC não permitido: ${channel}`);
};

const api: DeskglassApi = {
  invoke: (channel, ...args) => {
    allowed(INVOKE_CHANNELS, channel);
    return ipcRenderer.invoke(channel, ...args);
  },
  send: (channel, ...args) => {
    allowed(SEND_CHANNELS, channel);
    ipcRenderer.send(channel, ...args);
  },
  on: (channel, listener) => {
    allowed(EVENT_CHANNELS, channel);
    const wrapped = (_event: IpcRendererEvent, ...args: unknown[]) =>
      (listener as (...a: unknown[]) => void)(...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  pathForFile: (file) => webUtils.getPathForFile(file),
};

contextBridge.exposeInMainWorld('deskglass', api);
