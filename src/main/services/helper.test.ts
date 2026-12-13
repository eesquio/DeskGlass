import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HelperClient,
  HelperTimeoutError,
  HelperUnavailableError,
  helperRetryDelay,
  type HelperProcess,
} from './helper';

/** Processo falso: guarda o que o cliente escreveu e deixa o teste responder. */
class FakeProcess extends EventEmitter implements HelperProcess {
  stdin = new PassThrough();
  stdout = new PassThrough();
  stderr = new PassThrough();
  killed = false;
  written: { id: number; method: string; params?: unknown }[] = [];

  constructor() {
    super();
    let buffer = '';
    this.stdin.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines)
        this.written.push(JSON.parse(line) as { id: number; method: string; params?: unknown });
    });
  }

  reply(id: number, result: unknown): void {
    this.stdout.write(JSON.stringify({ id, result }) + '\n');
  }

  kill(): boolean {
    this.killed = true;
    this.exit(1);
    return true;
  }

  exit(code: number): void {
    this.emit('exit', code, null);
  }
}

const tick = () => new Promise<void>((r) => setImmediate(r));

function setup(exists = true) {
  const processes: FakeProcess[] = [];
  const client = new HelperClient({
    executable: 'C:/helper.exe',
    exists: () => exists,
    spawn: () => {
      const p = new FakeProcess();
      processes.push(p);
      return p;
    },
    logger: { info: () => {}, warn: () => {} },
  });
  return { client, processes };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('HelperClient', () => {
  it('manda os parâmetros na linha do pedido', async () => {
    const { client, processes } = setup();
    const done = client.request('audio.setMaster', 1000, { volume: 0.5 });
    await tick();
    const sent = processes[0]!.written[0]!;
    expect(sent).toEqual({ id: sent.id, method: 'audio.setMaster', params: { volume: 0.5 } });
    processes[0]!.reply(sent.id, null);
    await expect(done).resolves.toBeNull();
  });

  it('entrega cada resposta a quem pediu, mesmo fora de ordem', async () => {
    const { client, processes } = setup();
    const a = client.request('drives.list');
    const b = client.request('net.sample');
    await tick();
    const p = processes[0]!;
    expect(p.written.map((w) => w.method)).toEqual(['drives.list', 'net.sample']);
    p.reply(p.written[1]!.id, 'rede');
    p.reply(p.written[0]!.id, 'discos');
    await expect(a).resolves.toBe('discos');
    await expect(b).resolves.toBe('rede');
    expect(processes).toHaveLength(1);
  });

  it('remonta uma linha que chega partida em dois pedaços', async () => {
    const { client, processes } = setup();
    const a = client.request('ping');
    await tick();
    const p = processes[0]!;
    const line = JSON.stringify({ id: p.written[0]!.id, result: { version: '1' } }) + '\r\n';
    p.stdout.write(line.slice(0, 7));
    await tick();
    p.stdout.write(line.slice(7));
    await expect(a).resolves.toEqual({ version: '1' });
  });

  it('rejeita com erro do helper quando a resposta traz error', async () => {
    const { client, processes } = setup();
    const a = client.request('xyz');
    await tick();
    const p = processes[0]!;
    p.stdout.write(
      JSON.stringify({ id: p.written[0]!.id, error: { code: 'unknown-method', message: 'x' } }) +
        '\n',
    );
    await expect(a).rejects.toThrow('unknown-method');
  });

  it('tempo limite rejeita e a resposta atrasada é ignorada', async () => {
    const { client, processes } = setup();
    const a = client.request('drives.list', 1000);
    const caught = a.catch((e: unknown) => e);
    await tick();
    vi.advanceTimersByTime(1001);
    expect(await caught).toBeInstanceOf(HelperTimeoutError);
    const p = processes[0]!;
    expect(() => p.reply(p.written[0]!.id, 'tarde')).not.toThrow();
    await tick();
    expect(client.status()).toBe('running');
  });

  it('três tempos limite seguidos encerram o helper travado', async () => {
    const { client, processes } = setup();
    for (let i = 0; i < 3; i++) {
      const caught = client.request('net.sample', 1000).catch(() => null);
      await tick();
      vi.advanceTimersByTime(1001);
      await caught;
    }
    expect(processes[0]!.killed).toBe(true);
  });

  it('queda rejeita os pendentes e reinicia depois da espera', async () => {
    const { client, processes } = setup();
    const a = client.request('ping').catch((e: unknown) => e);
    await tick();
    processes[0]!.exit(3);
    expect(await a).toBeInstanceOf(Error);
    expect(client.status()).toBe('unavailable');

    // Durante a espera (1 s) não reinicia.
    await expect(client.request('ping')).rejects.toBeInstanceOf(HelperUnavailableError);
    expect(processes).toHaveLength(1);

    vi.advanceTimersByTime(1000);
    const b = client.request('ping');
    await tick();
    expect(processes).toHaveLength(2);
    processes[1]!.reply(processes[1]!.written[0]!.id, 'ok');
    await expect(b).resolves.toBe('ok');
    expect(client.status()).toBe('running');
  });

  it('a espera cresce a cada queda seguida e volta a 1 s após uma resposta boa', () => {
    expect([1, 2, 3, 4, 7, 20].map(helperRetryDelay)).toEqual([
      1000, 2000, 4000, 8000, 60_000, 60_000,
    ]);
  });

  it('executável ausente: indisponível, sem tentar iniciar', async () => {
    const { client, processes } = setup(false);
    await expect(client.request('ping')).rejects.toBeInstanceOf(HelperUnavailableError);
    expect(processes).toHaveLength(0);
    expect(client.status()).toBe('unavailable');
  });

  it('falha ao iniciar (evento error) vira indisponível', async () => {
    const { client, processes } = setup();
    const a = client.request('ping').catch((e: unknown) => e);
    await tick();
    processes[0]!.emit('error', Object.assign(new Error('spawn'), { code: 'ENOENT' }));
    expect(await a).toBeInstanceOf(HelperUnavailableError);
    expect(client.status()).toBe('unavailable');
  });

  it('dispose encerra o processo e recusa pedidos novos', async () => {
    const { client, processes } = setup();
    void client.request('ping').catch(() => null);
    await tick();
    client.dispose();
    expect(processes[0]!.killed).toBe(true);
    await expect(client.request('ping')).rejects.toBeInstanceOf(HelperUnavailableError);
  });
});
