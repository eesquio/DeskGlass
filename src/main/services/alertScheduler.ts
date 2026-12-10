import type { DueAlert } from '@widgets/data';
import type { Logger } from '../storage/repository';

/**
 * Espera máxima entre duas verificações. Timers longos não são confiáveis (o PC suspende, o
 * relógio muda, `setTimeout` estoura em 24,8 dias); com no máximo 60 s, qualquer desvio é
 * corrigido na verificação seguinte.
 */
export const MAX_WAIT_MS = 60_000;

export interface PendingAlert {
  domain: string;
  alert: DueAlert;
}

export interface AlertSchedulerOptions {
  /** Todos os alertas pendentes agora (calculados dos dados a cada verificação). */
  collect(): PendingAlert[];
  /** Registra nos dados que o alerta disparou (e grava). */
  fire(domain: string, key: string, firedAt: number): void;
  /** Mostra o aviso. `lateMs` = quanto passou da hora marcada. */
  notify(alert: DueAlert, lateMs: number): void;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  logger?: Logger;
}

/**
 * Agendador único dos avisos com hora marcada (lembretes, fim de timer). Não guarda estado
 * próprio além do timer: a cada verificação recalcula os alertas a partir dos dados, dispara
 * os vencidos e espera até o próximo (no máximo 60 s).
 */
export class AlertScheduler {
  private timer: unknown;
  private running = false;
  private checking = false;
  private again = false;
  /** Chaves já disparadas nesta sessão: se gravar falhar, o aviso não se repete em laço. */
  private readonly fired = new Set<string>();
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private readonly logger: Logger;

  constructor(private readonly opts: AlertSchedulerOptions) {
    this.now = opts.now ?? Date.now;
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.logger = opts.logger ?? console;
  }

  start(): void {
    this.running = true;
    this.check();
  }

  stop(): void {
    this.running = false;
    this.cancelTimer();
  }

  /** Os dados mudaram (lembrete novo, timer iniciado...). */
  reschedule(): void {
    if (this.running) this.check();
  }

  /** O PC voltou da suspensão, a tela foi desbloqueada ou o relógio mudou. */
  wake(): void {
    if (this.running) this.check();
  }

  private cancelTimer(): void {
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
  }

  private check(): void {
    // Disparar grava dados, e gravar chama reschedule(): roda de novo no fim, não aninhado.
    if (this.checking) {
      this.again = true;
      return;
    }
    this.checking = true;
    try {
      do {
        this.again = false;
        this.runOnce();
      } while (this.again);
    } finally {
      this.checking = false;
    }
  }

  private runOnce(): void {
    this.cancelTimer();
    const now = this.now();
    const all = this.safeCollect();
    const due = all
      .filter((p) => p.alert.at <= now && !this.fired.has(firedKey(p)))
      .sort((a, b) => a.alert.at - b.alert.at);

    for (const p of due) {
      this.fired.add(firedKey(p));
      try {
        this.opts.fire(p.domain, p.alert.key, now);
      } catch (error) {
        this.logger.warn(`Não foi possível registrar o aviso "${p.alert.title}"`, error);
      }
      const lateMs = now - p.alert.at;
      if (p.alert.staleAfterMs !== undefined && lateMs > p.alert.staleAfterMs) continue;
      try {
        this.opts.notify(p.alert, lateMs);
      } catch (error) {
        this.logger.warn(`Não foi possível mostrar o aviso "${p.alert.title}"`, error);
      }
    }

    const pending = (due.length > 0 ? this.safeCollect() : all).filter(
      (p) => !this.fired.has(firedKey(p)),
    );
    if (pending.length === 0) return; // nada agendado: nenhum timer acordando à toa
    const next = Math.min(...pending.map((p) => p.alert.at));
    const delay = Math.min(Math.max(next - now, 0), MAX_WAIT_MS);
    this.timer = this.setTimer(() => {
      this.timer = undefined;
      this.check();
    }, delay);
  }

  private safeCollect(): PendingAlert[] {
    try {
      return this.opts.collect();
    } catch (error) {
      this.logger.warn('Não foi possível calcular os avisos pendentes', error);
      return [];
    }
  }
}

const firedKey = (p: PendingAlert) => `${p.domain}:${p.alert.key}`;
