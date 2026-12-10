import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('deskglass', { version: process.versions.electron });
