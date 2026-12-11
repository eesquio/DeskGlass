import type { DriveStat, NetInterfaceRate } from '@shared/systemStats';

export type RateUnit = 'bits' | 'bytes';

/**
 * Interfaces que entram na conta. Automático = as conexões com gateway (a saída para a
 * internet), sem túneis: o tráfego de uma VPN também passa pela placa real e contaria em dobro.
 */
export function pickInterfaces(list: NetInterfaceRate[], choice: string): NetInterfaceRate[] {
  if (choice === 'auto') return list.filter((nic) => nic.hasGateway && nic.kind !== 'tunnel');
  return list.filter((nic) => nic.id === choice);
}

/**
 * Adaptadores internos do Windows (miniportas WAN, túneis de transição IPv6) que aparecem como
 * conexões mas ninguém escolheria: ficam fora da lista do painel.
 */
export function isSystemAdapter(nic: NetInterfaceRate): boolean {
  return /^WAN Miniport|Teredo|6to4|ISATAP|IP-HTTPS/i.test(nic.description);
}

/** Soma das interfaces escolhidas; null se não houver nenhuma ou faltar taxa em alguma. */
export function totalRate(list: NetInterfaceRate[]): { rx: number; tx: number } | null {
  if (list.length === 0) return null;
  let rx = 0;
  let tx = 0;
  for (const nic of list) {
    if (nic.rxPerSec === null || nic.txPerSec === null) return null;
    rx += nic.rxPerSec;
    tx += nic.txPerSec;
  }
  return { rx, tx };
}

const decimal = (value: number, digits: number) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Três algarismos significativos: 1,86 · 45,2 · 908. */
function threeDigits(value: number): string {
  if (value >= 100 || value === 0) return decimal(Math.round(value), 0);
  return decimal(value, value >= 10 ? 1 : 2);
}

/** Tamanho em base 1024 com os rótulos do Explorer do Windows (GB, TB). */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? decimal(Math.round(value), 0) : threeDigits(value)} ${units[unit]}`;
}

/**
 * Velocidade em base 1000. Bits por segundo é o padrão do Gerenciador de Tarefas e dos planos
 * de internet; bytes por segundo é como os navegadores mostram downloads.
 */
export function formatRate(bytesPerSec: number, unit: RateUnit): string {
  const units = unit === 'bits' ? ['kbps', 'Mbps', 'Gbps'] : ['KB/s', 'MB/s', 'GB/s'];
  let value = (unit === 'bits' ? bytesPerSec * 8 : bytesPerSec) / 1000;
  let index = 0;
  while (value >= 1000 && index < units.length - 1) {
    value /= 1000;
    index++;
  }
  return `${threeDigits(value)} ${units[index]}`;
}

/** "Disco local (C:)", "BACKUP (D:)", "Unidade removível (E:)" — como no Explorer. */
export function driveTitle(drive: DriveStat): string {
  const letter = drive.name.replace(/\\$/, '');
  const name = drive.label || (drive.kind === 'fixed' ? 'Disco local' : 'Unidade removível');
  return `${name} (${letter})`;
}

export const DISK_WARN_RATIO = 0.9;

/** Aviso quando a unidade passa de 90% usada. */
export function diskLevel(drive: DriveStat): 'ok' | 'warn' {
  if (drive.totalBytes <= 0) return 'ok';
  const used = (drive.totalBytes - drive.freeBytes) / drive.totalBytes;
  return used >= DISK_WARN_RATIO ? 'warn' : 'ok';
}

export function usedRatio(drive: DriveStat): number {
  if (drive.totalBytes <= 0) return 0;
  return Math.min(1, Math.max(0, (drive.totalBytes - drive.freeBytes) / drive.totalBytes));
}
