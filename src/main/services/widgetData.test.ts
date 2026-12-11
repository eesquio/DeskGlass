import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { CardInstance } from '@shared/config';
import { definePerCardDomain, type DataDomain } from '@widgets/data';
import type { DocumentRepository } from '../storage/repository';
import { WidgetDataService, createDomainRepository } from './widgetData';

const counter = definePerCardDomain({
  id: 'contador',
  version: 1,
  content: z.object({ value: z.number().int() }),
  emptyContent: () => ({ value: 0 }),
  op: z.discriminatedUnion('type', [
    z.object({ type: z.literal('inc') }),
    z.object({ type: z.literal('quebrar') }),
  ]),
  // 'quebrar' simula um bug do redutor: devolve um documento fora do schema.
  apply: (content, op) =>
    op.type === 'inc' ? { value: content.value + 1 } : ({ value: 'x' } as never),
  describe: (content) => `contador em ${content.value}`,
});

function memoryRepo(initial: unknown, readOnly = false) {
  const saved: unknown[] = [];
  const repo: DocumentRepository<unknown> = {
    readOnly,
    load: async () => initial,
    save: (d) => void saved.push(d),
    flush: async () => {},
  };
  return { repo, saved };
}

async function setup(initial: unknown = counter.defaults(), readOnly = false) {
  const { repo, saved } = memoryRepo(initial, readOnly);
  const onChange = vi.fn();
  const service = new WidgetDataService({
    domains: [counter],
    createRepo: () => repo,
    onChange,
  });
  await service.init();
  return { service, saved, onChange };
}

describe('WidgetDataService', () => {
  it('operação válida aplica, grava e avisa', async () => {
    const { service, saved, onChange } = await setup();
    service.mutate('contador', { cardId: 'a', op: { type: 'inc' } });
    expect(service.get('contador')).toEqual({ schemaVersion: 1, cards: { a: { value: 1 } } });
    expect(saved).toHaveLength(1);
    expect(onChange).toHaveBeenCalledWith('contador', service.get('contador'));
  });

  it('operação inválida ou domínio desconhecido é recusada sem gravar', async () => {
    const { service, saved, onChange } = await setup();
    expect(() => service.mutate('contador', { cardId: 'a', op: { type: 'nada' } })).toThrow();
    expect(() => service.mutate('contador', 'lixo')).toThrow();
    expect(() => service.mutate('outro', { cardId: 'a', op: { type: 'inc' } })).toThrow();
    expect(() => service.get('outro')).toThrow();
    expect(saved).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('redutor que gera documento inválido não grava nada', async () => {
    const { service, saved } = await setup();
    expect(() => service.mutate('contador', { cardId: 'a', op: { type: 'quebrar' } })).toThrow();
    expect(saved).toHaveLength(0);
    expect(service.get('contador')).toEqual(counter.defaults());
  });

  it('arquivo de versão mais nova: somente leitura, edição recusada', async () => {
    const { service, saved } = await setup(counter.defaults(), true);
    expect(() => service.mutate('contador', { cardId: 'a', op: { type: 'inc' } })).toThrow(
      /somente leitura/,
    );
    expect(saved).toHaveLength(0);
  });

  it('remover card apaga só os dados dele; dados de card inexistente ficam', async () => {
    const initial = { schemaVersion: 1, cards: { a: { value: 2 }, b: { value: 1 } } };
    const { service, saved } = await setup(initial);
    expect(service.describeCard('a', [])).toEqual(['contador em 2']);
    expect(service.describeCard('zzz', [])).toEqual([]);
    service.removeCard('a', []);
    expect(service.get('contador')).toEqual({ schemaVersion: 1, cards: { b: { value: 1 } } });
    expect(saved).toHaveLength(1);
    service.removeCard('zzz', []);
    expect(saved).toHaveLength(1);
  });

  it('domínio global recebe os cards existentes para decidir o que apagar', async () => {
    // Ex.: o histórico da área de transferência só some com o último card dele.
    const shared: DataDomain<{ schemaVersion: number; items: number }, never> = {
      id: 'compartilhado',
      version: 1,
      schema: z.object({ schemaVersion: z.number(), items: z.number() }),
      opSchema: z.never(),
      defaults: () => ({ schemaVersion: 1, items: 3 }),
      migrations: [],
      apply: (doc) => doc,
      describeCard: (doc, cardId, ctx) =>
        ctx.cards.filter((c) => c.id !== cardId).length === 0 ? `${doc.items} itens` : null,
      removeCard: (doc, cardId, ctx) =>
        ctx.cards.filter((c) => c.id !== cardId).length === 0 ? { ...doc, items: 0 } : doc,
    };
    const { repo } = memoryRepo(shared.defaults());
    const service = new WidgetDataService({
      domains: [shared as DataDomain],
      createRepo: () => repo,
      onChange: () => {},
    });
    await service.init();
    const card = (id: string) => ({ id }) as CardInstance;
    expect(service.describeCard('a', [card('a'), card('b')])).toEqual([]);
    service.removeCard('a', [card('a'), card('b')]);
    expect(service.get('compartilhado')).toMatchObject({ items: 3 });
    expect(service.describeCard('b', [card('b')])).toEqual(['3 itens']);
    service.removeCard('b', [card('b')]);
    expect(service.get('compartilhado')).toMatchObject({ items: 0 });
  });
});

describe('createDomainRepository', () => {
  let dir = '';
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('grava data/<id>.json com schemaVersion; arquivo sem versão começa vazio', async () => {
    dir = await mkdtemp(join(tmpdir(), 'deskglass-'));
    await mkdir(join(dir, 'data'));
    await writeFile(join(dir, 'data', 'contador.json'), JSON.stringify({ cards: { a: 5 } }));
    const repo = createDomainRepository(dir, counter);
    expect(await repo.load()).toEqual({ schemaVersion: 1, cards: {} });
    repo.save({ schemaVersion: 1, cards: { a: { value: 3 } } });
    await repo.flush();
    const saved = JSON.parse(await readFile(join(dir, 'data', 'contador.json'), 'utf8'));
    expect(saved).toEqual({ schemaVersion: 1, cards: { a: { value: 3 } } });
  });
});
