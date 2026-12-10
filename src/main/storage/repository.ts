/**
 * Contrato de persistência de um documento (configuração, notas, tarefas...).
 * A implementação atual grava JSON; trocar por SQLite ou outro serviço exige só
 * uma nova implementação desta interface.
 */
export interface DocumentRepository<T> {
  /** Lê o documento (migrando e recuperando de backup se preciso). */
  load(): Promise<T>;
  /** Agenda a gravação (com debounce). Ignorado quando `readOnly`. */
  save(data: T): void;
  /** Grava imediatamente o que estiver pendente. */
  flush(): Promise<void>;
  /** Verdadeiro quando o arquivo veio de uma versão mais nova do app. */
  readonly readOnly: boolean;
}

export interface Logger {
  info(message: string): void;
  warn(message: string, error?: unknown): void;
}
