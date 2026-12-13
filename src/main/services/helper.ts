import { spawn as nodeSpawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import type { EventEmitter } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import type { Logger } from '../storage/repository';

/**
 * Cliente do helper nativo (native/DeskGlass.Helper): um processo filho que responde pedidos em
 * JSON, uma linha por mensagem, via stdio. O helper lê o sistema e ajusta volume e rádios; se faltar ou
 * cair, os widgets mostram "indisponível" e o resto do app segue normal.
 */

export interface HelperProcess extends EventEmitter {
  stdin: Writable;
  stdout: Readable;
  stderr: Readable;
  kill(): boolean;
}

export class HelperUnavailableError extends Error {
  constructor(reason: string) {
    super(`Helper nativo indisponível: ${reason}`);
    this.name = 'HelperUnavailableError';
  }
}

export class HelperTimeoutError extends Error {
  constructor(method: string) {
    super(`O helper não respondeu a tempo (${method})`);
    this.name = 'HelperTimeoutError';
  }
}

export class HelperError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(`${code}: ${message}`);
    this.name = 'HelperError';
  }
}

export type HelperStatus = 'idle' | 'running' | 'unavailable';

const RETRY_FIRST_MS = 1000;
const RETRY_MAX_MS = 60_000;
/** Tempos limite seguidos que indicam um helper travado (é encerrado e reiniciado). */
const MAX_TIMEOUTS = 3;

/** Espera antes de reiniciar após a n-ésima queda seguida: 1, 2, 4, 8… até 60 s. */
export function helperRetryDelay(failures: number): number {
  return Math.min(RETRY_FIRST_MS * 2 ** Math.max(0, failures - 1), RETRY_MAX_MS);
}

interface Pending {
  method: string;
  resolve(value: unknown): void;
  reject(error: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

export interface HelperClientOptions {
  executable: string;
  spawn?: (executable: string) => HelperProcess;
  exists?: (path: string) => boolean;
  logger?: Logger;
}

const defaultSpawn = (executable: string): HelperProcess =>
  nodeSpawn(executable, [], { stdio: 'pipe', windowsHide: true });

export class HelperClient {
  private proc: HelperProcess | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private failures = 0;
  private retryAt = 0;
  private timeouts = 0;
  private missing = false;
  private disposed = false;
  private buffer = '';

  constructor(private readonly options: HelperClientOptions) {}

  status(): HelperStatus {
    if (this.proc) return 'running';
    if (this.missing || this.failures > 0 || this.disposed) return 'unavailable';
    return 'idle';
  }

  request<T>(method: string, timeoutMs = 5000, params?: object): Promise<T> {
    let proc: HelperProcess;
    try {
      proc = this.ensureStarted();
    } catch (error) {
      return Promise.reject(error as Error);
    }
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new HelperTimeoutError(method));
        if (++this.timeouts >= MAX_TIMEOUTS) {
          this.options.logger?.warn('Helper nativo travado: reiniciando');
          proc.kill();
        }
      }, timeoutMs);
      this.pending.set(id, { method, resolve: resolve as (v: unknown) => void, reject, timer });
      proc.stdin.write(JSON.stringify({ id, method, params }) + '\n');
    });
  }

  dispose(): void {
    this.disposed = true;
    const proc = this.proc;
    this.proc = null;
    this.rejectAll(new HelperUnavailableError('app encerrando'));
    if (proc) {
      proc.stdin.end();
      proc.kill();
    }
  }

  private ensureStarted(): HelperProcess {
    if (this.disposed) throw new HelperUnavailableError('app encerrando');
    if (this.proc) return this.proc;
    const exists = this.options.exists ?? existsSync;
    if (!exists(this.options.executable)) {
      this.missing = true;
      throw new HelperUnavailableError(`arquivo não encontrado (${this.options.executable})`);
    }
    this.missing = false;
    if (Date.now() < this.retryAt) throw new HelperUnavailableError('reiniciando');

    const proc = (this.options.spawn ?? defaultSpawn)(this.options.executable);
    this.proc = proc;
    this.buffer = '';
    this.timeouts = 0;
    proc.stdout.setEncoding?.('utf8');
    proc.stdout.on('data', (chunk: string | Buffer) => {
      if (this.proc === proc) this.onData(chunk.toString());
    });
    proc.stderr.on('data', (chunk: string | Buffer) => {
      this.options.logger?.warn(`Helper nativo: ${chunk.toString().trim()}`);
    });
    // stdin fechado do outro lado: o erro de escrita chega aqui e é tratado pelo 'exit'.
    proc.stdin.on('error', () => {});
    proc.on('error', (error: Error) => this.onExit(proc, error));
    proc.on('exit', (code: number | null) =>
      this.onExit(proc, new Error(`helper encerrou (código ${String(code)})`)),
    );
    return proc;
  }

  private onData(text: string): void {
    this.buffer += text;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() ?? '';
    for (const raw of lines) {
      const line = raw.trim();
      if (line) this.onLine(line);
    }
  }

  private onLine(line: string): void {
    let message: { id?: unknown; result?: unknown; error?: { code?: unknown; message?: unknown } };
    try {
      message = JSON.parse(line) as typeof message;
    } catch {
      this.options.logger?.warn(`Helper nativo mandou uma linha inválida: ${line.slice(0, 200)}`);
      return;
    }
    if (typeof message.id !== 'number') return;
    const pending = this.pending.get(message.id);
    // Resposta de um pedido que já estourou o tempo: ignorada.
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    this.failures = 0;
    this.timeouts = 0;
    if (message.error) {
      pending.reject(
        new HelperError(String(message.error.code ?? 'erro'), String(message.error.message ?? '')),
      );
    } else {
      pending.resolve(message.result);
    }
  }

  private onExit(proc: HelperProcess, error: Error): void {
    if (this.proc !== proc) return;
    this.proc = null;
    if (this.disposed) return;
    this.failures++;
    this.retryAt = Date.now() + helperRetryDelay(this.failures);
    this.options.logger?.warn('Helper nativo parou', error);
    this.rejectAll(new HelperUnavailableError(error.message));
  }

  private rejectAll(error: Error): void {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(error);
    }
    this.pending.clear();
  }
}
