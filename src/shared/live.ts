/** Leitura do sistema feita pelo helper. Indisponível mantém o último valor conhecido. */
export interface LiveState<T> {
  status: 'idle' | 'ok' | 'unavailable';
  value: T | null;
}
