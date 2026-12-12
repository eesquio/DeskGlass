import { netRates, type DriveStat, type RawNetSample, type SystemStats } from '@shared/systemStats';
import type { Logger } from '../storage/repository';

/**
 * Leituras de disco e rede para o widget Disco e rede, feitas pelo helper nativo. Um único timer,
 * ativo só com os cards visíveis e algum card de Disco e rede: rede a cada segundo, discos a
 * cada 30 s (o espaço livre muda devagar).
 */

export const NET_EVERY_MS = 1000;
export const DRIVES_EVERY_MS = 30_000;

export interface StatsHelper {
  request<T>(method: string, timeoutMs?: number): Promise<T>;
}

export interface SystemStatsOptions {
  helper: StatsHelper;
  onUpdate(stats: SystemStats): void;
  logger?: Logger;
}

export class SystemStatsService {
  private active = false;
  /** Muda a cada ativação: um ciclo antigo que termina depois não agenda outro. */
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private prev: RawNetSample | null = null;
  private drivesAt = 0;
  private stats: SystemStats = { status: 'idle', drives: null, net: null };

  constructor(private readonly options: SystemStatsOptions) {}

  get(): SystemStats {
    return this.stats;
  }

  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.prev = null;
    if (on) void this.tick(this.generation);
  }

  dispose(): void {
    this.setActive(false);
  }

  private async tick(generation: number): Promise<void> {
    const startedAt = Date.now();
    const wantDrives = this.stats.drives === null || startedAt - this.drivesAt >= DRIVES_EVERY_MS;
    const [net, drives] = await Promise.allSettled([
      this.options.helper.request<RawNetSample>('net.sample'),
      wantDrives ? this.options.helper.request<DriveStat[]>('drives.list') : Promise.resolve(null),
    ]);
    if (generation !== this.generation) return;

    let { drives: driveList, net: netSample } = this.stats;
    if (drives.status === 'fulfilled' && drives.value) {
      driveList = drives.value;
      this.drivesAt = startedAt;
    }
    if (net.status === 'fulfilled') {
      netSample = { at: Date.now(), interfaces: netRates(this.prev, net.value) };
      this.prev = net.value;
    } else {
      this.prev = null;
    }
    const failed = net.status === 'rejected';
    if (failed && this.stats.status !== 'unavailable') {
      this.options.logger?.warn('Leitura de disco e rede indisponível', net.reason);
    }
    this.stats = { status: failed ? 'unavailable' : 'ok', drives: driveList, net: netSample };
    this.options.onUpdate(this.stats);

    const wait = Math.max(0, NET_EVERY_MS - (Date.now() - startedAt));
    this.timer = setTimeout(() => void this.tick(generation), wait);
  }
}
