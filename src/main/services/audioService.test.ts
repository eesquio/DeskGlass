import { describe, expect, it, vi } from 'vitest';
import { AudioCommands } from './audioService';
import { HelperError } from './helper';

const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

function setup() {
  const sent: { method: string; params: unknown; done(error?: Error): void }[] = [];
  const request = <T>(method: string, _timeout?: number, params?: object) =>
    new Promise<T>((resolve, reject) =>
      sent.push({
        method,
        params,
        done: (error) => (error ? reject(error) : resolve(null as T)),
      }),
    );
  const onStart = vi.fn();
  const onIdle = vi.fn();
  return { sent, onStart, onIdle, commands: new AudioCommands({ request }, { onStart, onIdle }) };
}

describe('AudioCommands', () => {
  it('arrastar rápido: manda um por vez e só o valor mais recente', async () => {
    const { sent, commands, onIdle } = setup();
    const results = [0.1, 0.2, 0.3, 0.4].map((volume) => commands.setMaster({ volume }));
    expect(sent.map((s) => s.params)).toEqual([{ volume: 0.1 }]);
    sent[0]!.done();
    await flush();
    expect(sent.map((s) => s.params)).toEqual([{ volume: 0.1 }, { volume: 0.4 }]);
    expect(onIdle).not.toHaveBeenCalled();
    sent[1]!.done();
    await expect(Promise.all(results)).resolves.toEqual(Array(4).fill({ ok: true }));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('volume e mudo do mesmo alvo se juntam; alvos diferentes não', async () => {
    const { sent, commands } = setup();
    void commands.setMaster({ volume: 1 });
    void commands.setApp('edge', { volume: 0.5 });
    void commands.setApp('edge', { muted: true });
    void commands.setApp('steam', { muted: true });
    for (let i = 0; i < 3; i++) {
      sent[i]!.done();
      await flush();
    }
    expect(sent.slice(1)).toMatchObject([
      { method: 'audio.setApp', params: { key: 'edge', volume: 0.5, muted: true } },
      { method: 'audio.setApp', params: { key: 'steam', muted: true } },
    ]);
  });

  it('erro vira motivo e não trava a fila', async () => {
    const { sent, commands } = setup();
    const first = commands.setApp('fechado', { volume: 1 });
    const second = commands.setDevice('x');
    sent[0]!.done(new HelperError('not-found', 'sumiu'));
    await expect(first).resolves.toEqual({ ok: false, reason: 'not-found' });
    sent[1]!.done(new Error('qualquer'));
    await expect(second).resolves.toEqual({ ok: false, reason: 'failed' });
  });
});
