import { z } from 'zod';
import type { BackupProblem } from '@shared/backup';
import type { AlertContext, DataDomain } from '@widgets/data';
import { runMigrations, type Migration } from '../storage/migrations';

/**
 * Arquivo de backup (`.deskglass`): um JSON com a configuração e os dados dos widgets, cada
 * documento com o próprio `schemaVersion`, para que um backup antigo passe pelas migrações.
 */

const FORMAT = 'deskglass-backup';
const FORMAT_VERSION = 1;

export interface Backup {
  appVersion: string;
  createdAt: number;
  config: unknown;
  /** Documento de cada domínio; os que faltam não são tocados ao restaurar. */
  data: Record<string, unknown>;
}

/** Como validar e migrar um documento. */
export interface DocSpec {
  id: string;
  version: number;
  schema: z.ZodType;
  migrations: readonly Migration[];
}

const envelopeSchema = z.object({
  format: z.literal(FORMAT),
  formatVersion: z.number().int().positive(),
  appVersion: z.string().max(40),
  createdAt: z.number().finite(),
  config: z.unknown(),
  data: z.record(z.string(), z.unknown()),
});

export function serializeBackup(backup: Backup): string {
  return JSON.stringify({ format: FORMAT, formatVersion: FORMAT_VERSION, ...backup }, null, 2);
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: BackupProblem };

/** Confere o arquivo inteiro: ou tudo é aproveitável, ou nada é. */
export function parseBackup(
  text: string,
  specs: { config: DocSpec; domains: readonly DocSpec[] },
): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, reason: 'not-backup' };
  }
  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) {
    const ours = (raw as { format?: unknown } | null)?.format === FORMAT;
    return { ok: false, reason: ours ? 'damaged' : 'not-backup' };
  }
  const { formatVersion, appVersion, createdAt, config, data } = envelope.data;
  if (formatVersion > FORMAT_VERSION) return { ok: false, reason: 'newer' };

  const domains = new Map(specs.domains.map((d) => [d.id, d]));
  const docs: { spec: DocSpec; doc: unknown }[] = [{ spec: specs.config, doc: config }];
  for (const [id, doc] of Object.entries(data)) {
    const spec = domains.get(id);
    // Conteúdo de um widget que esta versão não conhece: restaurar sem ele perderia dados.
    if (!spec) return { ok: false, reason: 'newer' };
    docs.push({ spec, doc });
  }

  const valid: unknown[] = [];
  for (const { spec, doc } of docs) {
    try {
      const migrated = runMigrations(doc, spec.migrations, spec.version);
      if (migrated.fromFuture) return { ok: false, reason: 'newer' };
      valid.push(spec.schema.parse(migrated.data));
    } catch {
      return { ok: false, reason: 'damaged' };
    }
  }
  return {
    ok: true,
    backup: {
      appVersion,
      createdAt,
      config: valid[0],
      data: Object.fromEntries(docs.slice(1).map(({ spec }, i) => [spec.id, valid[i + 1]])),
    },
  };
}

/** Limite de segurança: nenhum domínio real precisa de tantas rodadas. */
const MAX_ROUNDS = 1000;

/** Marca como avisados os alertas já vencidos, para a restauração não disparar avisos antigos. */
export function settleAlerts(domain: DataDomain, doc: unknown, ctx: AlertContext): unknown {
  if (!domain.alerts || !domain.fire) return doc;
  let current = doc;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const due = domain.alerts(current, ctx).filter((alert) => alert.at <= ctx.now);
    if (due.length === 0) break;
    let next = current;
    for (const alert of due) next = domain.fire(next, alert.key, ctx.now, ctx);
    if (next === current) break;
    current = next;
  }
  return current;
}
