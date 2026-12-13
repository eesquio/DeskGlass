import type { LiveState } from '@shared/live';
import type { Logger } from '../storage/repository';

export interface LiveStateOptions<T> {
  read(): Promise<T>;
  everyMs: number;
  /** Chamado só quando o estado muda. */
  onUpdate(state: LiveState<T>): void;
  logger?: Logger;
}

/** Leitura periódica de um estado do sistema, com um único timer, parada quando inativa. */
export class LiveStateService<T> {
  private active = false;
  /** Muda a cada ativação ou invalidação: uma leitura antiga que termina depois é descartada. */
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private state: LiveState<T> = { status: 'idle', value: null };

  constructor(private readonly options: LiveStateOptions<T>) {}

  get(): LiveState<T> {
    return this.state;
  }

  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.invalidate();
    if (on) this.refresh();
  }

  /** Descarta a leitura em andamento e para o ciclo até o próximo `refresh`. */
  invalidate(): void {
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Lê agora e retoma o ciclo. */
  refresh(): void {
    if (!this.active) return;
    this.invalidate();
    void this.tick(this.generation);
  }

  dispose(): void {
    this.setActive(false);
  }

  private async tick(generation: number): Promise<void> {
    let next: LiveState<T>;
    try {
      next = { status: 'ok', value: await this.options.read() };
    } catch (error) {
      if (generation === this.generation && this.state.status !== 'unavailable') {
        this.options.logger?.warn('Leitura do sistema indisponível', error);
      }
      next = { status: 'unavailable', value: this.state.value };
    }
    if (generation !== this.generation) return;
    if (JSON.stringify(next) !== JSON.stringify(this.state)) {
      this.state = next;
      this.options.onUpdate(next);
    }
    this.timer = setTimeout(() => void this.tick(generation), this.options.everyMs);
  }
}
