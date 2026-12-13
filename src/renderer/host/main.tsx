import '@ui/zodSetup';
import { createRoot, type Root } from 'react-dom/client';
import type { CardInstance } from '@shared/config';
import type { AppSnapshot } from '@shared/ipc';
import { CardContext } from '@ui/CardContext';
import '@ui/glass.css';
import './host.css';
import { ticker } from '@ui/useNow';
import '@widgets/registry';
import { CardFrame } from './CardFrame';
import { installStyles } from './styles';
import { playChime } from '@ui/chime';

/**
 * Host oculto: abre uma janela filha (window.open) por card e desenha o card nela.
 * Todas as janelas compartilham este processo de renderização.
 */

const api = window.deskglass;

interface OpenCard {
  win: Window;
  /** Documento em que o card foi desenhado. */
  doc: Document;
  root: Root;
  dispose: () => void;
}

const open = new Map<string, OpenCard>();
let snapshot: AppSnapshot | null = null;

/** Prepara o documento da janela para receber o card. */
function mount(win: Window, id: string): OpenCard {
  const doc = win.document;
  doc.title = `DeskGlass card ${id}`;
  doc.documentElement.lang = 'pt-BR';
  const dispose = installStyles(doc);
  const container = doc.createElement('div');
  container.id = 'dg-root';
  doc.body.appendChild(container);
  return { win, doc, root: createRoot(container), dispose };
}

function openCard(card: CardInstance): OpenCard | null {
  const win = window.open('about:blank', `card:${card.id}`);
  if (!win) {
    console.error(`Não foi possível abrir a janela do card ${card.id}`);
    return null;
  }
  return mount(win, card.id);
}

/**
 * A janela acabou de carregar. Às vezes o Chromium conclui o `about:blank` depois de o card já ter
 * sido desenhado e troca o documento por um vazio: sem isto o card ficaria invisível.
 */
function remountIfReplaced(id: string): void {
  const entry = open.get(id);
  if (!entry || entry.win.closed || entry.win.document === entry.doc) return;
  entry.root.unmount();
  entry.dispose();
  open.set(id, mount(entry.win, id));
  reconcile();
}

function closeCard(id: string, entry: OpenCard): void {
  entry.root.unmount();
  entry.dispose();
  if (!entry.win.closed) entry.win.close();
  open.delete(id);
}

function reconcile(): void {
  if (!snapshot) return;
  const { cards, themes, editMode, settings } = snapshot;
  const ids = new Set(cards.map((c) => c.id));

  for (const [id, entry] of open) {
    if (!ids.has(id) || entry.win.closed) closeCard(id, entry);
  }
  for (const card of cards) {
    let entry = open.get(card.id);
    if (!entry) {
      const created = openCard(card);
      if (!created) continue;
      entry = created;
      open.set(card.id, entry);
    }
    entry.root.render(
      <CardContext.Provider
        value={{ win: entry.win, doc: entry.win.document, cardId: card.id, preview: false }}
      >
        <CardFrame card={card} themes={themes} editMode={editMode} />
      </CardContext.Provider>,
    );
  }
  // Cards ocultos não precisam de relógio rodando.
  ticker.setPaused(!settings.cardsVisible);
}

api.on('state:changed', (next) => {
  snapshot = next;
  reconcile();
});
api.on('card:loaded', remountIfReplaced);
api.on('clock:refresh', () => ticker.refresh());
api.on('alert:sound', () => playChime());
void api.invoke('state:get').then((initial) => {
  snapshot ??= initial;
  reconcile();
});
