import type { DragEvent } from 'react';
import { pathForFile } from '@ui/services';
import { normalizeUrl } from './logic';

export type DroppedTarget = { kind: 'path' | 'url'; target: string };

/** Arquivos e pastas do Explorer viram caminhos; links do navegador viram sites. */
export function droppedTargets(e: DragEvent): DroppedTarget[] {
  const files = Array.from(e.dataTransfer.files)
    .map((file) => pathForFile(file))
    .filter(Boolean)
    .map((target) => ({ kind: 'path' as const, target }));
  if (files.length) return files;
  const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
  const urls = text
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => normalizeUrl(line))
    .filter((url): url is string => url !== null);
  return urls.map((target) => ({ kind: 'url' as const, target }));
}

/** Aceita o arrasto (sem isso o Windows mostra o cursor de "proibido"). */
export function allowDrop(e: DragEvent): void {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'link';
}
