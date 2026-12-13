import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import type { CardInstance } from '@shared/config';
import type { DataDomain } from '@widgets/data';
import { createJsonRepository } from '../storage/jsonRepository';
import type { DocumentRepository, Logger } from '../storage/repository';

/** Repositório de um domínio: `data/<id>.json`, backups rotativos em `backups/`. */
export function createDomainRepository(
  dataDir: string,
  domain: DataDomain,
): DocumentRepository<unknown> {
  return createJsonRepository<unknown>({
    filePath: join(dataDir, 'data', `${domain.id}.json`),
    backupDir: join(dataDir, 'backups'),
    currentVersion: domain.version,
    migrations: domain.migrations,
    schema: domain.schema,
    defaults: () => domain.defaults(),
    ...(domain.keepBackups !== undefined && { keepBackups: domain.keepBackups }),
  });
}

export interface WidgetDataOptions {
  domains: readonly DataDomain[];
  createRepo(domain: DataDomain): DocumentRepository<unknown>;
  onChange(domainId: string, doc: unknown): void;
  now?: () => number;
  newId?: () => string;
  logger?: Logger;
}

/**
 * Guarda os documentos de conteúdo dos widgets. Toda mudança passa por `mutate` (operação
 * validada → redutor → documento validado → gravação), nunca pelo documento inteiro vindo
 * de um renderer.
 */
export class WidgetDataService {
  private readonly docs = new Map<string, unknown>();
  private readonly repos = new Map<string, DocumentRepository<unknown>>();
  private readonly domains = new Map<string, DataDomain>();
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly logger: Logger;

  constructor(private readonly opts: WidgetDataOptions) {
    for (const domain of opts.domains) this.domains.set(domain.id, domain);
    this.now = opts.now ?? Date.now;
    this.newId = opts.newId ?? randomUUID;
    this.logger = opts.logger ?? console;
  }

  async init(): Promise<void> {
    for (const domain of this.domains.values()) {
      const repo = this.opts.createRepo(domain);
      this.repos.set(domain.id, repo);
      this.docs.set(domain.id, await repo.load());
    }
  }

  /** Lista dos domínios (para o agendador de alertas). */
  list(): readonly DataDomain[] {
    return [...this.domains.values()];
  }

  /** Algum documento veio de uma versão mais nova do app. */
  get readOnly(): boolean {
    return [...this.repos.values()].some((r) => r.readOnly);
  }

  get(domainId: string): unknown {
    this.domain(domainId);
    return this.docs.get(domainId);
  }

  /** Aplica uma operação vinda de um renderer. Operação inválida: erro, nada muda. */
  mutate(domainId: string, rawOp: unknown): unknown {
    const domain = this.domain(domainId);
    const op = domain.opSchema.parse(rawOp);
    return this.commit(domain, (doc) =>
      domain.apply(doc, op, { now: this.now(), newId: this.newId }),
    );
  }

  /** Aplica uma mudança do próprio processo principal (ex.: alerta disparado). */
  update(domainId: string, change: (doc: unknown) => unknown): unknown {
    return this.commit(this.domain(domainId), change);
  }

  /** O que cada domínio apagaria junto com o card. */
  describeCard(cardId: string, cards: readonly CardInstance[]): string[] {
    const lines: string[] = [];
    for (const domain of this.domains.values()) {
      const line = domain.describeCard?.(this.docs.get(domain.id), cardId, { cards });
      if (line) lines.push(line);
    }
    return lines;
  }

  /** Apaga os dados do card em todos os domínios (o usuário já confirmou). */
  removeCard(cardId: string, cards: readonly CardInstance[]): void {
    for (const domain of this.domains.values()) {
      if (!domain.removeCard) continue;
      try {
        this.commit(domain, (doc) => domain.removeCard!(doc, cardId, { cards }));
      } catch (error) {
        this.logger.warn(`Não foi possível apagar os dados de "${domain.id}" do card`, error);
      }
    }
  }

  async flush(): Promise<void> {
    await Promise.allSettled([...this.repos.values()].map((r) => r.flush()));
  }

  private domain(domainId: string): DataDomain {
    const domain = this.domains.get(domainId);
    if (!domain) throw new Error(`Domínio de dados desconhecido: ${domainId}`);
    return domain;
  }

  private commit(domain: DataDomain, change: (doc: unknown) => unknown): unknown {
    const doc = this.docs.get(domain.id);
    const next = change(doc);
    if (next === doc) return doc;
    const repo = this.repos.get(domain.id);
    if (!repo || repo.readOnly) {
      throw new Error(
        `Os dados de "${domain.id}" foram gravados por uma versão mais nova do DeskGlass e estão em somente leitura.`,
      );
    }
    // Um redutor com defeito nunca chega ao disco.
    const valid = domain.schema.parse(next);
    this.docs.set(domain.id, valid);
    repo.save(valid);
    this.opts.onChange(domain.id, valid);
    return valid;
  }
}
