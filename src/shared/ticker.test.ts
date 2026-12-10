import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTicker } from './ticker';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 16, 59, 58, 500));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createTicker', () => {
  it('avisa assinantes de segundo a cada virada de segundo', () => {
    const ticker = createTicker();
    const calls: number[] = [];
    ticker.subscribe('second', () => calls.push(new Date().getSeconds()));
    vi.advanceTimersByTime(2600);
    expect(calls).toEqual([59, 0, 1]);
  });

  it('avisa assinantes de minuto só quando o minuto muda', () => {
    const ticker = createTicker();
    const minute = vi.fn();
    ticker.subscribe('minute', minute);
    vi.advanceTimersByTime(1000);
    expect(minute).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(minute).toHaveBeenCalledTimes(1);
  });

  it('usa um único timer para todos os assinantes', () => {
    const ticker = createTicker();
    ticker.subscribe('second', () => {});
    ticker.subscribe('second', () => {});
    ticker.subscribe('minute', () => {});
    expect(vi.getTimerCount()).toBe(1);
  });

  it('para o timer quando não há assinantes', () => {
    const ticker = createTicker();
    const off = ticker.subscribe('second', () => {});
    off();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pausado não dispara; ao retomar avisa todos na hora', () => {
    const ticker = createTicker();
    const second = vi.fn();
    const minute = vi.fn();
    ticker.subscribe('second', second);
    ticker.subscribe('minute', minute);
    ticker.setPaused(true);
    vi.advanceTimersByTime(5000);
    expect(second).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    ticker.setPaused(false);
    expect(second).toHaveBeenCalledTimes(1);
    expect(minute).toHaveBeenCalledTimes(1);
  });

  it('refresh avisa todos imediatamente (ex.: depois de retomar da suspensão)', () => {
    const ticker = createTicker();
    const minute = vi.fn();
    ticker.subscribe('minute', minute);
    ticker.refresh();
    expect(minute).toHaveBeenCalledTimes(1);
  });
});
