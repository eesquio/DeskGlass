import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('deskglass', {
  version: process.versions.electron,
  cardReady: (cardId: string) => ipcRenderer.send('card:ready', cardId),
});
