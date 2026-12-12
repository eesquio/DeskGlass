/**
 * Leituras de disco e rede vindas do helper nativo, e o cálculo de velocidade (lógica pura,
 * usada pelo processo principal; os widgets recebem as taxas prontas).
 */

export interface DriveStat {
  /** Raiz da unidade, ex.: "C:\\". */
  name: string;
  label: string;
  kind: 'fixed' | 'removable';
  totalBytes: number;
  freeBytes: number;
}

export interface RawNetInterface {
  id: string;
  name: string;
  description: string;
  kind: string;
  up: boolean;
  hasGateway: boolean;
  rxBytes: number;
  txBytes: number;
}

/** Amostra crua do helper; `at` em ms de um relógio monotônico. */
export interface RawNetSample {
  at: number;
  interfaces: RawNetInterface[];
}

export interface NetInterfaceRate {
  id: string;
  name: string;
  description: string;
  kind: string;
  hasGateway: boolean;
  /** Bytes por segundo; null quando não há como comparar (primeira leitura, contador zerado). */
  rxPerSec: number | null;
  txPerSec: number | null;
}

export interface NetSample {
  /** Hora da leitura (Date.now). */
  at: number;
  interfaces: NetInterfaceRate[];
}

export type SystemStatsStatus = 'idle' | 'ok' | 'unavailable';

export interface SystemStats {
  status: SystemStatsStatus;
  drives: DriveStat[] | null;
  net: NetSample | null;
}

/** Intervalo acima do qual duas amostras não são comparadas (ex.: o PC dormiu no meio). */
export const MAX_SAMPLE_GAP_MS = 5000;

/**
 * O Windows lista filtros de rede (WFP, QoS, Npcap…) como placas próprias, com os mesmos
 * contadores da placa real e nome terminado em "-0000". Somá-los multiplicaria a velocidade.
 */
export function isFilterInterface(name: string): boolean {
  return /-\d{4}$/.test(name);
}

/** Interfaces que valem mostrar: ligadas, sem loopback e sem os filtros duplicados. */
function relevant(nic: RawNetInterface): boolean {
  return nic.up && nic.kind !== 'loopback' && !isFilterInterface(nic.name);
}

/** Velocidade de cada interface entre duas amostras do helper. */
export function netRates(prev: RawNetSample | null, next: RawNetSample): NetInterfaceRate[] {
  const elapsed = prev ? next.at - prev.at : 0;
  const comparable = elapsed > 0 && elapsed <= MAX_SAMPLE_GAP_MS;
  const before = new Map(prev?.interfaces.map((nic) => [nic.id, nic]));
  return next.interfaces.filter(relevant).map((nic) => {
    const old = comparable ? before.get(nic.id) : undefined;
    const valid = old !== undefined && nic.rxBytes >= old.rxBytes && nic.txBytes >= old.txBytes;
    return {
      id: nic.id,
      name: nic.name,
      description: nic.description,
      kind: nic.kind,
      hasGateway: nic.hasGateway,
      rxPerSec: valid ? ((nic.rxBytes - old.rxBytes) * 1000) / elapsed : null,
      txPerSec: valid ? ((nic.txBytes - old.txBytes) * 1000) / elapsed : null,
    };
  });
}
