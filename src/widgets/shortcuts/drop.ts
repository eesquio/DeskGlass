import type { DragEvent } from 'react';
import { addShortcuts, pathForFile } from '@ui/services';
import { MAX_SHORTCUTS, normalizeUrl, type AddProblem } from './logic';

const PROBLEMS: Record<AddProblem, string> = {
  duplicate: 'Já está na lista.',
  invalid: 'Só entram arquivos, pastas, programas e links de sites.',
  full: `A lista está cheia (${MAX_SHORTCUTS} atalhos).`,
};

/** Acrescenta os itens e devolve, em texto, o que ficou de fora (null se tudo entrou). */
export async function addTargets(
  cardId: string,
  targets: DroppedTarget[],
  label?: string,
): Promise<string | null> {
  if (targets.length === 0) return PROBLEMS.invalid;
  try {
    const problems = await addShortcuts(
      cardId,
      targets.map((t) => ({ ...t, label })),
    );
    return problems.map((p) => PROBLEMS[p]).join(' ') || null;
  } catch {
    return 'Não foi possível adicionar.';
  }
}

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
