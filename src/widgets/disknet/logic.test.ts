import { describe, expect, it } from 'vitest';
import type { DriveStat, NetInterfaceRate } from '@shared/systemStats';
import {
  diskLevel,
  driveTitle,
  formatBytes,
  formatRate,
  isSystemAdapter,
  pickInterfaces,
  totalRate,
} from './logic';

const rate = (
  id: string,
  rx: number | null,
  tx: number | null,
  extra: Partial<NetInterfaceRate> = {},
): NetInterfaceRate => ({
  id,
  name: id,
  description: id,
  kind: 'ethernet',
  hasGateway: false,
  rxPerSec: rx,
  txPerSec: tx,
  ...extra,
});

describe('pickInterfaces', () => {
  const list = [
    rate('eth', 100, 10, { hasGateway: true }),
    rate('wifi', 50, 5, { kind: 'wifi' }),
    rate('vpn', 100, 10, { kind: 'tunnel', hasGateway: true }),
  ];

  it('automático: só as conexões com gateway, sem túneis (VPN contaria em dobro)', () => {
    expect(pickInterfaces(list, 'auto').map((i) => i.id)).toEqual(['eth']);
  });

  it('adaptador escolhido; ausente → nenhum', () => {
    expect(pickInterfaces(list, 'wifi').map((i) => i.id)).toEqual(['wifi']);
    expect(pickInterfaces(list, 'sumiu')).toEqual([]);
  });

  it('total soma os escolhidos; sem taxa em algum → null', () => {
    expect(totalRate([rate('a', 100, 10), rate('b', 50, 5)])).toEqual({ rx: 150, tx: 15 });
    expect(totalRate([rate('a', 100, 10), rate('b', null, null)])).toBeNull();
    expect(totalRate([])).toBeNull();
  });
});

describe('isSystemAdapter', () => {
  it('esconde adaptadores internos do Windows da lista de conexões', () => {
    const nic = (name: string, description: string, kind = 'ethernet') =>
      rate(name, 0, 0, { name, description, kind });
    expect(isSystemAdapter(nic('Conexão Local* 6', 'WAN Miniport (IP)'))).toBe(true);
    expect(isSystemAdapter(nic('Teredo', 'Microsoft Teredo Tunneling Adapter', 'tunnel'))).toBe(
      true,
    );
    expect(isSystemAdapter(nic('Ethernet', 'Realtek Gaming 2.5GbE Family Controller'))).toBe(false);
    expect(isSystemAdapter(nic('VPN', 'WireGuard Tunnel', 'other'))).toBe(false);
  });
});

describe('formatação', () => {
  it('bytes em base 1024 com três algarismos, como o Explorer', () => {
    expect(formatBytes(2_047_207_272_448)).toBe('1,86 TB');
    expect(formatBytes(975_490_379_776)).toBe('908 GB');
    expect(formatBytes(48_535_150_182)).toBe('45,2 GB');
    expect(formatBytes(0)).toBe('0 B');
  });

  it('velocidade em bits (padrão do Gerenciador de Tarefas) ou bytes, base 1000', () => {
    expect(formatRate(1_537_500, 'bits')).toBe('12,3 Mbps');
    expect(formatRate(106_250, 'bits')).toBe('850 kbps');
    expect(formatRate(0, 'bits')).toBe('0 kbps');
    expect(formatRate(1_200_000, 'bytes')).toBe('1,20 MB/s');
    expect(formatRate(300, 'bytes')).toBe('0,30 KB/s');
  });

  it('nome da unidade', () => {
    const d = (name: string, label: string, kind: DriveStat['kind']): DriveStat => ({
      name,
      label,
      kind,
      totalBytes: 1,
      freeBytes: 1,
    });
    expect(driveTitle(d('C:\\', '', 'fixed'))).toBe('Disco local (C:)');
    expect(driveTitle(d('D:\\', 'BACKUP', 'fixed'))).toBe('BACKUP (D:)');
    expect(driveTitle(d('E:\\', '', 'removable'))).toBe('Unidade removível (E:)');
  });

  it('aviso a partir de 90% usado', () => {
    const drive = (free: number): DriveStat => ({
      name: 'C:\\',
      label: '',
      kind: 'fixed',
      totalBytes: 1000,
      freeBytes: free,
    });
    expect(diskLevel(drive(101))).toBe('ok');
    expect(diskLevel(drive(100))).toBe('warn');
    expect(diskLevel({ ...drive(0), totalBytes: 0 })).toBe('ok');
  });
});
