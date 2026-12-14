import { setTimeout as sleep } from 'node:timers/promises';
import {
  comparableSamples,
  hardwareState,
  type HardwareState,
  type RawHardwareSample,
} from '@shared/hardware';

export const HARDWARE_EVERY_MS = 2000;
/** Pausa entre as duas leituras iniciais: o card já abre com o uso, em vez de "—". */
export const FIRST_GAP_MS = 500;

interface HardwareHelper {
  request<T>(method: string): Promise<T>;
}

/** Leitura de CPU, GPU e memória: o uso sai da comparação com a leitura anterior. */
export function createHardwareReader(
  helper: HardwareHelper,
  wait: (ms: number) => Promise<unknown> = sleep,
): () => Promise<HardwareState> {
  let last: RawHardwareSample | null = null;
  const sample = () => helper.request<RawHardwareSample>('hardware.sample');
  return async () => {
    let prev = last;
    let next = await sample();
    if (!comparableSamples(prev, next)) {
      prev = next;
      await wait(FIRST_GAP_MS);
      next = await sample();
    }
    last = next;
    return hardwareState(prev, next);
  };
}
