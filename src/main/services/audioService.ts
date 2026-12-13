import type { AudioChange, AudioResult } from '@shared/audio';
import { HelperError } from './helper';

export interface RequestHelper {
  request<T>(method: string, timeoutMs?: number, params?: object): Promise<T>;
}

interface Command {
  target: string;
  method: string;
  params: Record<string, unknown>;
  waiters: ((result: AudioResult) => void)[];
}

/**
 * Comandos de áudio, um por vez (o helper atende em paralelo e poderia trocar a ordem). Enquanto
 * um roda, mudanças do mesmo alvo se juntam: arrastar o volume manda só o valor mais recente.
 */
export class AudioCommands {
  private readonly queue: Command[] = [];
  private running = false;

  constructor(
    private readonly helper: RequestHelper,
    private readonly hooks: { onStart(): void; onIdle(): void },
  ) {}

  setMaster(change: AudioChange): Promise<AudioResult> {
    return this.enqueue('master', 'audio.setMaster', { ...change });
  }

  setApp(key: string, change: AudioChange): Promise<AudioResult> {
    return this.enqueue(`app:${key}`, 'audio.setApp', { key, ...change });
  }

  setDevice(id: string): Promise<AudioResult> {
    return this.enqueue('device', 'audio.setDevice', { id });
  }

  private enqueue(
    target: string,
    method: string,
    params: Record<string, unknown>,
  ): Promise<AudioResult> {
    return new Promise((resolve) => {
      const waiting = this.queue.find((c) => c.target === target);
      if (waiting) {
        Object.assign(waiting.params, params);
        waiting.waiters.push(resolve);
      } else {
        this.queue.push({ target, method, params, waiters: [resolve] });
      }
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    this.hooks.onStart();
    for (let command = this.queue.shift(); command; command = this.queue.shift()) {
      let result: AudioResult = { ok: true };
      try {
        await this.helper.request(command.method, undefined, command.params);
      } catch (error) {
        const missing = error instanceof HelperError && error.code === 'not-found';
        result = { ok: false, reason: missing ? 'not-found' : 'failed' };
      }
      for (const done of command.waiters) done(result);
    }
    this.running = false;
    this.hooks.onIdle();
  }
}
