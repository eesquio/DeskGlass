import { describe, expect, it } from 'vitest';
import { isFilterInterface, netRates, type RawNetSample } from './systemStats';

function nic(
  id: string,
  rx: number,
  tx: number,
  extra: Partial<RawNetSample['interfaces'][0]> = {},
) {
  return {
    id,
    name: id,
    description: id,
    kind: 'ethernet',
    up: true,
    hasGateway: false,
    rxBytes: rx,
    txBytes: tx,
    ...extra,
  };
}

describe('netRates', () => {
  it('bytes por segundo pelo relógio do helper', () => {
    const prev = { at: 10_000, interfaces: [nic('eth', 1_000, 500)] };
    const next = { at: 12_000, interfaces: [nic('eth', 5_000, 1_500)] };
    const [eth] = netRates(prev, next);
    expect(eth).toMatchObject({ id: 'eth', rxPerSec: 2_000, txPerSec: 500 });
  });

  it('primeira amostra e interface nova ficam sem taxa', () => {
    const next = { at: 1_000, interfaces: [nic('eth', 10, 10)] };
    expect(netRates(null, next)[0]).toMatchObject({ rxPerSec: null, txPerSec: null });
    const prev = { at: 0, interfaces: [] };
    expect(netRates(prev, next)[0]).toMatchObject({ rxPerSec: null, txPerSec: null });
  });

  it('contador que diminuiu (placa reconectada) não vira pico', () => {
    const prev = { at: 0, interfaces: [nic('eth', 9_000_000_000, 100)] };
    const next = { at: 1_000, interfaces: [nic('eth', 200, 150)] };
    expect(netRates(prev, next)[0]).toMatchObject({ rxPerSec: null, txPerSec: null });
  });

  it('intervalo longo demais (suspensão) ou não positivo zera a comparação', () => {
    const prev = { at: 0, interfaces: [nic('eth', 0, 0)] };
    const late = { at: 60_000, interfaces: [nic('eth', 6_000_000, 0)] };
    expect(netRates(prev, late)[0]!.rxPerSec).toBeNull();
    const same = { at: 0, interfaces: [nic('eth', 10, 0)] };
    expect(netRates(prev, same)[0]!.rxPerSec).toBeNull();
  });

  it('deixa de fora interfaces desligadas, loopback e filtros duplicados', () => {
    const next = {
      at: 1_000,
      interfaces: [
        nic('eth', 1, 1, { hasGateway: true }),
        nic('lo', 0, 0, { kind: 'loopback' }),
        nic('off', 0, 0, { up: false }),
        nic('Ethernet-WFP Native MAC Layer LightWeight Filter-0000', 1, 1),
      ],
    };
    expect(netRates(null, next).map((i) => i.id)).toEqual(['eth']);
  });
});

describe('isFilterInterface', () => {
  it('reconhece os filtros que o Windows lista como placas', () => {
    expect(isFilterInterface('Ethernet-QoS Packet Scheduler-0000')).toBe(true);
    expect(isFilterInterface('Conexão Local* 6-WFP 802.3 MAC Layer LightWeight Filter-0000')).toBe(
      true,
    );
    expect(isFilterInterface('Ethernet')).toBe(false);
    expect(isFilterInterface('Wi-Fi 2')).toBe(false);
  });
});
