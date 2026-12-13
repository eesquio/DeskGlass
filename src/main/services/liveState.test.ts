import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveStateService } from './liveState';

const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(read: () => Promise<number>) {
  const updates: unknown[] = [];
  const live = new LiveStateService<number>({
    read,
    everyMs: 1000,
    onUpdate: (s) => updates.push(s),
  });
  return { live, updates };
}

describe('LiveStateService', () => {
  it('inativo não lê; ativar lê na hora e avisa só quando muda', async () => {
    let value = 1;
    const read = vi.fn(async () => value);
    const { live, updates } = setup(read);
    await flush();
    expect(read).not.toHaveBeenCalled();
    live.setActive(true);
    await flush();
    await vi.advanceTimersByTimeAsync(2000);
    expect(read).toHaveBeenCalledTimes(3);
    expect(updates).toEqual([{ status: 'ok', value: 1 }]);
    value = 2;
    await vi.advanceTimersByTimeAsync(1000);
    expect(updates.at(-1)).toEqual({ status: 'ok', value: 2 });
    live.setActive(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(4);
  });

  it('falha → indisponível com o último valor, e volta sozinho', async () => {
    let fail = false;
    const { live, updates } = setup(async () => {
      if (fail) throw new Error('caiu');
      return 7;
    });
    live.setActive(true);
    await flush();
    fail = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(updates.at(-1)).toEqual({ status: 'unavailable', value: 7 });
    fail = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(live.get()).toEqual({ status: 'ok', value: 7 });
  });

  it('invalidate descarta a leitura que já estava em andamento', async () => {
    const resolvers: ((n: number) => void)[] = [];
    const { live, updates } = setup(() => new Promise((r) => resolvers.push(r)));
    live.setActive(true);
    live.invalidate();
    resolvers[0]!(1); // leitura começada antes do comando: valor antigo
    await flush();
    expect(updates).toEqual([]);
    live.refresh();
    resolvers[1]!(2);
    await flush();
    expect(updates).toEqual([{ status: 'ok', value: 2 }]);
  });

  it('refresh inativo não lê nada', async () => {
    const read = vi.fn(async () => 1);
    const { live } = setup(read);
    live.refresh();
    await flush();
    expect(read).not.toHaveBeenCalled();
  });
});
