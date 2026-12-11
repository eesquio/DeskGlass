import { z } from 'zod';
import type { CardInstance } from '@shared/config';

/**
 * Dados de conteúdo dos widgets (notas, tarefas, lembretes...). Cada domínio vira um arquivo
 * `data/<id>.json` no processo principal. Os renderers mandam operações; o principal valida,
 * aplica o redutor puro, grava e transmite o documento novo.
 */

/** Passo de migração do documento (`from` → `from + 1`), igual ao do repositório. */
export interface DataMigration {
  from: number;
  migrate(data: unknown): unknown;
}

export interface DataContext {
  /** Hora da operação (ms desde a época). */
  now: number;
  /** Id novo e único para itens criados pela operação. */
  newId(): string;
}

/** Aviso com hora marcada (lembrete, fim de timer) que o agendador do principal dispara. */
export interface DueAlert {
  /** Identifica a ocorrência: o mesmo `key` nunca dispara duas vezes. */
  key: string;
  at: number;
  title: string;
  body: string;
  sound: boolean;
  cardId?: string;
  /** Vencido há mais que isto (ms): é registrado sem notificar (ex.: timer de ontem). */
  staleAfterMs?: number;
}

/** O que os alertas de um domínio podem consultar. */
export interface AlertContext {
  cards: readonly CardInstance[];
  /** Fuso do Windows (as horas dos lembretes são locais). */
  timeZone: string;
  now: number;
}

/** O que a remoção de um card pode consultar. */
export interface RemovalContext {
  /** Todos os cards antes da remoção, inclusive o que está sendo removido. */
  cards: readonly CardInstance[];
}

// Métodos (não propriedades) para que um DataDomain específico caiba em DataDomain<unknown>.
export interface DataDomain<D = unknown, Op = unknown> {
  id: string;
  version: number;
  schema: z.ZodType<D>;
  opSchema: z.ZodType<Op>;
  defaults(): D;
  migrations: readonly DataMigration[];
  /** Redutor puro. Devolve o mesmo objeto quando nada muda (nada a gravar). */
  apply(doc: D, op: Op, ctx: DataContext): D;
  /** Apaga o que pertence ao card (já confirmado pelo usuário). */
  removeCard?(doc: D, cardId: string, ctx: RemovalContext): D;
  /** O que será apagado junto com o card ("3 notas"), ou null se nada. */
  describeCard?(doc: D, cardId: string, ctx: RemovalContext): string | null;
  /** Cópias de segurança mantidas (padrão 10). 0 = nenhuma: dado que não deve sobrar no disco. */
  keepBackups?: number;
  alerts?(doc: D, ctx: AlertContext): DueAlert[];
  /** Registra que o alerta `key` disparou (para não disparar de novo). */
  fire?(doc: D, key: string, firedAt: number, ctx: AlertContext): D;
}

/** Limite do id de card aceito nas operações (ids reais são UUIDs). */
const cardIdSchema = z.string().min(1).max(64);

export interface PerCardDoc<C> {
  schemaVersion: number;
  cards: Record<string, C>;
}

export interface PerCardOp<O> {
  cardId: string;
  op: O;
}

export interface PerCardSpec<C, O> {
  id: string;
  version: number;
  content: z.ZodType<C>;
  emptyContent(): C;
  op: z.ZodType<O>;
  /** Redutor do conteúdo de um card; devolve o mesmo objeto quando nada muda. */
  apply(content: C, op: O, ctx: DataContext): C;
  describe(content: C): string | null;
  /** Migrações a partir da v1 (a v0 — arquivo sem versão, nunca gravado — começa vazia). */
  migrations?: readonly DataMigration[];
  /** Avisos de um card (a chave volta prefixada com o id do card). */
  alerts?(content: C, card: CardInstance, ctx: AlertContext): DueAlert[];
  /** Registra o disparo de um aviso do card (`key` sem o prefixo). */
  fire?(content: C, key: string, firedAt: number, card: CardInstance, ctx: AlertContext): C;
}

/** Chave de aviso de um card: "<cardId>|<chave do conteúdo>". */
const KEY_SEP = '|';

/** Domínio em que cada card tem o seu próprio conteúdo (notas, tarefas, compras...). */
export function definePerCardDomain<C, O>(
  spec: PerCardSpec<C, O>,
): DataDomain<PerCardDoc<C>, PerCardOp<O>> {
  const schema = z.object({
    schemaVersion: z.number().int(),
    cards: z.record(z.string(), spec.content),
  });
  return {
    id: spec.id,
    version: spec.version,
    schema,
    opSchema: z.object({ cardId: cardIdSchema, op: spec.op }),
    defaults: () => ({ schemaVersion: spec.version, cards: {} }),
    migrations: [{ from: 0, migrate: () => ({ cards: {} }) }, ...(spec.migrations ?? [])],
    apply(doc, { cardId, op }, ctx) {
      const current = doc.cards[cardId] ?? spec.emptyContent();
      const next = spec.apply(current, op, ctx);
      if (next === current) return doc;
      return { ...doc, cards: { ...doc.cards, [cardId]: next } };
    },
    removeCard(doc, cardId) {
      if (!(cardId in doc.cards)) return doc;
      const cards = { ...doc.cards };
      delete cards[cardId];
      return { ...doc, cards };
    },
    describeCard(doc, cardId) {
      const content = doc.cards[cardId];
      return content === undefined ? null : spec.describe(content);
    },
    ...(spec.alerts && {
      alerts(doc: PerCardDoc<C>, ctx: AlertContext): DueAlert[] {
        return ctx.cards.flatMap((card) => {
          const content = doc.cards[card.id];
          if (content === undefined) return [];
          return spec.alerts!(content, card, ctx).map((alert) => ({
            ...alert,
            key: `${card.id}${KEY_SEP}${alert.key}`,
            cardId: card.id,
          }));
        });
      },
    }),
    ...(spec.fire && {
      fire(doc: PerCardDoc<C>, key: string, firedAt: number, ctx: AlertContext): PerCardDoc<C> {
        const sep = key.indexOf(KEY_SEP);
        const cardId = key.slice(0, sep);
        const card = ctx.cards.find((c) => c.id === cardId);
        const content = doc.cards[cardId];
        if (sep < 0 || !card || content === undefined) return doc;
        const next = spec.fire!(content, key.slice(sep + 1), firedAt, card, ctx);
        return next === content ? doc : { ...doc, cards: { ...doc.cards, [cardId]: next } };
      },
    }),
  };
}
