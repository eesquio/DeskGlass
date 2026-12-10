import { useSyncExternalStore } from 'react';
import type { ConfirmRequest } from '@shared/ipc';

/**
 * Conteúdo dos widgets (notas, tarefas...) guardado pelo processo principal. Widgets leem com
 * `useWidgetData` e mudam com `mutateWidgetData`; o documento novo chega por `data:changed`
 * a todas as janelas, inclusive à que pediu a mudança.
 */
const api = window.deskglass;

interface DomainStore {
  doc: unknown;
  version: number;
  started: boolean;
  listeners: Set<() => void>;
  subscribe(listener: () => void): () => void;
}

const stores = new Map<string, DomainStore>();
let eventsStarted = false;

function setDoc(domain: string, doc: unknown): void {
  const s = store(domain);
  s.doc = doc;
  s.version++;
  for (const listener of s.listeners) listener();
}

function store(domain: string): DomainStore {
  let s = stores.get(domain);
  if (s) return s;
  const created: DomainStore = {
    doc: null,
    version: 0,
    started: false,
    listeners: new Set(),
    subscribe(listener) {
      if (!eventsStarted) {
        eventsStarted = true;
        api.on('data:changed', setDoc);
      }
      if (!created.started) {
        created.started = true;
        const before = created.version;
        api
          .invoke('data:get', domain)
          .then((doc) => {
            // Um evento que chegou antes da resposta é mais novo do que ela.
            if (created.version === before) setDoc(domain, doc);
          })
          .catch((error: unknown) => console.error(`Falha ao ler os dados de "${domain}"`, error));
      }
      created.listeners.add(listener);
      return () => created.listeners.delete(listener);
    },
  };
  stores.set(domain, created);
  s = created;
  return s;
}

/** Documento do domínio; null enquanto carrega. */
export function useWidgetData<D>(domain: string): D | null {
  const s = store(domain);
  return useSyncExternalStore(s.subscribe, () => s.doc) as D | null;
}

/** Manda uma operação ao processo principal. Retorna false (e registra) se ela foi recusada. */
export function mutateWidgetData(domain: string, op: unknown): Promise<boolean> {
  return api.invoke('data:mutate', domain, op).then(
    () => true,
    (error: unknown) => {
      console.error(`Operação recusada em "${domain}"`, error);
      return false;
    },
  );
}

/** Pede confirmação com um diálogo do Windows ("Cancelar" é o padrão). */
export function confirmDialog(request: ConfirmRequest): Promise<boolean> {
  return api.invoke('ui:confirm', request);
}

/** Copia texto pela área de transferência do sistema (funciona sem foco na janela). */
export function copyText(text: string): Promise<void> {
  return api.invoke('clipboard:write-text', text);
}

export function readClipboardText(): Promise<string> {
  return api.invoke('clipboard:read-text');
}
