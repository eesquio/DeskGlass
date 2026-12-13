import type { RadioKind, RadioResult } from '@shared/radios';
import type { RequestHelper } from './audioService';
import { HelperError } from './helper';

/** Ligar um rádio pode levar alguns segundos. */
const SET_TIMEOUT_MS = 15_000;

/** Liga ou desliga o Wi-Fi ou o Bluetooth e relê o estado, tenha dado certo ou não. */
export function createSetRadio(
  helper: RequestHelper,
  live: { invalidate(): void; refresh(): void },
) {
  return async (kind: RadioKind, on: boolean): Promise<RadioResult> => {
    live.invalidate();
    try {
      await helper.request('radios.set', SET_TIMEOUT_MS, { kind, on });
      return { ok: true };
    } catch (error) {
      const code = error instanceof HelperError ? error.code : '';
      return { ok: false, reason: code === 'denied' || code === 'not-found' ? code : 'failed' };
    } finally {
      live.refresh();
    }
  };
}
