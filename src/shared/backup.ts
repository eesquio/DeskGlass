/** Por que um arquivo não pode ser importado. */
export type BackupProblem = 'not-backup' | 'damaged' | 'newer' | 'too-big' | 'read-only';

/** `path`: o arquivo exportado ou, ao importar, a cópia de segurança do que existia antes. */
export type BackupResult =
  | { status: 'done'; path: string }
  | { status: 'canceled' }
  | { status: 'invalid'; reason: BackupProblem }
  | { status: 'failed' };
