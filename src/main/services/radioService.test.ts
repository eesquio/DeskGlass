import { describe, expect, it } from 'vitest';
import { HelperError } from './helper';
import { createSetRadio } from './radioService';

function setup(outcome: () => Promise<unknown>) {
  const order: string[] = [];
  const sent: { method: string; params: unknown }[] = [];
  const request = <T>(method: string, _timeout?: number, params?: object) => {
    order.push('pedido');
    sent.push({ method, params });
    return outcome() as Promise<T>;
  };
  const live = { invalidate: () => order.push('invalida'), refresh: () => order.push('relê') };
  return { order, sent, setRadio: createSetRadio({ request }, live) };
}

describe('createSetRadio', () => {
  it('descarta a leitura em andamento, pede a troca e relê', async () => {
    const { order, sent, setRadio } = setup(async () => null);
    await expect(setRadio('wifi', true)).resolves.toEqual({ ok: true });
    expect(order).toEqual(['invalida', 'pedido', 'relê']);
    expect(sent).toEqual([{ method: 'radios.set', params: { kind: 'wifi', on: true } }]);
  });

  it('diz o motivo da recusa e relê mesmo assim', async () => {
    const denied = setup(async () => Promise.reject(new HelperError('denied', 'x')));
    await expect(denied.setRadio('wifi', true)).resolves.toEqual({ ok: false, reason: 'denied' });
    expect(denied.order.at(-1)).toBe('relê');
    const failed = setup(async () => Promise.reject(new Error('x')));
    await expect(failed.setRadio('wifi', true)).resolves.toEqual({ ok: false, reason: 'failed' });
  });
});
