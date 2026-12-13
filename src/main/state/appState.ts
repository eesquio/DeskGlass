import { EventEmitter } from 'node:events';
import type { CustomTheme } from '@shared/appearance';
import type { AppSettings, CardInstance, ConfigDocument } from '@shared/config';
import type { DocumentRepository } from '../storage/repository';

/**
 * Fonte única de verdade do app no processo principal. Toda alteração grava pelo
 * repositório (com debounce) e emite `changed`.
 */
export class AppState extends EventEmitter<{ changed: [] }> {
  private doc: ConfigDocument;
  private edit = false;

  constructor(
    private readonly repo: DocumentRepository<ConfigDocument>,
    initial: ConfigDocument,
  ) {
    super();
    this.doc = initial;
  }

  get cards(): readonly CardInstance[] {
    return this.doc.cards;
  }

  get themes(): readonly CustomTheme[] {
    return this.doc.themes;
  }

  get settings(): AppSettings {
    return this.doc.settings;
  }

  get editMode(): boolean {
    return this.edit;
  }

  get readOnly(): boolean {
    return this.repo.readOnly;
  }

  /** Documento inteiro (para exportar). */
  get document(): ConfigDocument {
    return this.doc;
  }

  card(id: string): CardInstance | undefined {
    return this.doc.cards.find((c) => c.id === id);
  }

  addCard(card: CardInstance): void {
    this.commit({ ...this.doc, cards: [...this.doc.cards, card] });
  }

  updateCard(id: string, update: (card: CardInstance) => CardInstance): void {
    if (!this.card(id)) return;
    this.commit({
      ...this.doc,
      cards: this.doc.cards.map((c) => (c.id === id ? update(c) : c)),
    });
  }

  removeCard(id: string): void {
    this.commit({ ...this.doc, cards: this.doc.cards.filter((c) => c.id !== id) });
  }

  updateSettings(patch: Partial<AppSettings>): void {
    this.commit({ ...this.doc, settings: { ...this.doc.settings, ...patch } });
  }

  /** Alteração arbitrária do documento (ex.: operações puras de shared/themes.ts). */
  update(fn: (doc: ConfigDocument) => ConfigDocument): void {
    const next = fn(this.doc);
    if (next !== this.doc) this.commit(next);
  }

  /** Troca tudo (backup importado, já validado). Sai do modo de edição. */
  replace(doc: ConfigDocument): void {
    this.edit = false;
    this.commit(doc);
  }

  setEditMode(on: boolean): void {
    if (this.edit === on) return;
    this.edit = on;
    this.emit('changed');
  }

  flush(): Promise<void> {
    return this.repo.flush();
  }

  private commit(doc: ConfigDocument): void {
    this.doc = doc;
    this.repo.save(doc);
    this.emit('changed');
  }
}
