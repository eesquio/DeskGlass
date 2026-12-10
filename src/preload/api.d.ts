export {};

declare global {
  interface Window {
    deskglass: { version: string; cardReady(cardId: string): void };
  }
}
