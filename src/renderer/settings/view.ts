/** Seção aberta na janela de configurações. */
export type View =
  { kind: 'gallery' } | { kind: 'card'; id: string } | { kind: 'themes' } | { kind: 'general' };
