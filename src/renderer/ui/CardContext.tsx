import { createContext, useContext } from 'react';

/** Onde o widget está sendo desenhado: a janela/documento do card (ou da pré-visualização). */
export interface CardContextValue {
  win: Window;
  doc: Document;
  cardId: string;
  /** Desenhado como pré-visualização na janela de configurações. */
  preview: boolean;
}

export const CardContext = createContext<CardContextValue | null>(null);

export function useCardContext(): CardContextValue {
  const value = useContext(CardContext);
  if (!value) throw new Error('useCardContext fora de um card');
  return value;
}
