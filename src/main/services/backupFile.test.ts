import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { CardInstance } from '@shared/config';
import type { DataDomain } from '@widgets/data';
import { dataDomain as reminders } from '@widgets/reminders/main';
import { parseBackup, serializeBackup, settleAlerts, type DocSpec } from './backupFile';

const config: DocSpec = {
  id: 'config',
  version: 2,
  schema: z.object({ schemaVersion: z.literal(2), cards: z.array(z.string()) }),
  migrations: [{ from: 1, migrate: (d) => ({ cards: [(d as { card: string }).card] }) }],
};
const notes: DocSpec = {
  id: 'notes',
  version: 1,
  schema: z.object({ schemaVersion: z.literal(1), text: z.string() }),
  migrations: [],
};
const specs = { config, domains: [notes] };
const full = {
  appVersion: '0.6.0',
  createdAt: Date.UTC(2026, 11, 14),
  config: { schemaVersion: 2, cards: ['a'] },
  data: { notes: { schemaVersion: 1, text: 'olá' } },
};
const changed = (change: object) =>
  JSON.stringify({ ...(JSON.parse(serializeBackup(full)) as object), ...change });

describe('arquivo de backup', () => {
  it('ida e volta', () => {
    expect(parseBackup(serializeBackup(full), specs)).toEqual({ ok: true, backup: full });
  });

  it('aceita o arquivo salvo com BOM por um editor', () => {
    expect(parseBackup('\uFEFF' + serializeBackup(full), specs).ok).toBe(true);
  });

  it('migra documentos de versões antigas do app', () => {
    const result = parseBackup(changed({ config: { schemaVersion: 1, card: 'x' } }), specs);
    expect(result).toMatchObject({
      ok: true,
      backup: { config: { schemaVersion: 2, cards: ['x'] } },
    });
  });

  it('recusa o que não é um backup', () => {
    for (const text of ['', 'oi', '[]', '{}', '{"format":"outro"}']) {
      expect(parseBackup(text, specs)).toEqual({ ok: false, reason: 'not-backup' });
    }
  });

  it('recusa o arquivo inteiro se uma parte for inválida', () => {
    expect(parseBackup(changed({ data: { notes: { schemaVersion: 1 } } }), specs)).toEqual({
      ok: false,
      reason: 'damaged',
    });
    expect(parseBackup(changed({ config: null }), specs)).toEqual({ ok: false, reason: 'damaged' });
  });

  it('recusa arquivo de versão mais nova (formato, documento ou conteúdo desconhecido)', () => {
    for (const change of [
      { formatVersion: 99 },
      { config: { schemaVersion: 3, cards: [] } },
      { data: { futuro: { schemaVersion: 1 } } },
    ]) {
      expect(parseBackup(changed(change), specs)).toEqual({ ok: false, reason: 'newer' });
    }
  });
});

describe('settleAlerts', () => {
  it('marca como avisado o que já venceu, sem tocar no que está por vir', () => {
    // Cada disparo tira o primeiro da lista, como um lembrete que se repete.
    const domain = {
      id: 'r',
      alerts: (doc: number[]) => doc.slice(0, 1).map((at) => ({ key: String(at), at })),
      fire: (doc: number[]) => doc.slice(1),
    } as unknown as DataDomain;
    const ctx = { cards: [], timeZone: 'UTC', now: 100 };
    expect(settleAlerts(domain, [10, 50, 100, 200], ctx)).toEqual([200]);
  });

  it('lembretes de verdade: os vencidos se calam, os próximos continuam', () => {
    const now = Date.UTC(2026, 11, 14, 12);
    const reminder = (id: string, at: string, repeat: string) => ({
      ...{ id, title: id, notes: '', at, repeat, sound: true, enabled: true },
      handledUntil: Date.UTC(2026, 0, 1),
    });
    const doc = {
      schemaVersion: 1,
      reminders: [
        reminder('único vencido', '2026-03-01T09:00', 'none'),
        reminder('diário', '2026-02-01T09:00', 'daily'),
        reminder('futuro', '2026-12-20T09:00', 'none'),
      ],
    };
    const ctx = {
      cards: [{ id: 'c', widgetType: 'reminders' } as CardInstance],
      timeZone: 'UTC',
      now,
    };
    const domain = reminders as DataDomain<unknown, unknown>;
    expect(domain.alerts!(doc, ctx).some((a) => a.at <= now)).toBe(true);
    const settled = settleAlerts(domain, doc, ctx);
    const next = domain.alerts!(settled, ctx);
    expect(next.filter((a) => a.at <= now)).toEqual([]);
    expect(next.map((a) => a.title).sort()).toEqual(['diário', 'futuro']);
  });

  it('domínio sem avisos fica igual', () => {
    const doc = { a: 1 };
    expect(
      settleAlerts({ id: 'n' } as unknown as DataDomain, doc, {
        cards: [],
        timeZone: 'UTC',
        now: 1,
      }),
    ).toBe(doc);
  });
});
