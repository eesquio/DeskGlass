import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HelperClient } from './helper';

/** Integração com o helper compilado (npm run build:native); pulado se ele ainda não existe. */
const executable = resolve(__dirname, '../../../resources/native/deskglass-helper.exe');

describe.skipIf(!existsSync(executable))('helper nativo real', () => {
  it('responde ping, discos e rede', async () => {
    const client = new HelperClient({ executable });
    try {
      await expect(client.request('ping')).resolves.toEqual({ version: '1' });
      const drives = await client.request<{ name: string; totalBytes: number }[]>('drives.list');
      expect(drives.some((d) => d.name === 'C:\\' && d.totalBytes > 0)).toBe(true);
      const sample = await client.request<{ at: number; interfaces: unknown[] }>('net.sample');
      expect(sample.at).toBeGreaterThan(0);
      expect(sample.interfaces.length).toBeGreaterThan(0);
      expect(client.status()).toBe('running');
    } finally {
      client.dispose();
    }
  });

  it('lê áudio e rádios e recusa alvos que não existem (sem mudar nada no PC)', async () => {
    const client = new HelperClient({ executable });
    try {
      const audio = await client.request<{ devices: unknown[]; sessions: unknown[] }>(
        'audio.state',
      );
      expect(Array.isArray(audio.devices) && Array.isArray(audio.sessions)).toBe(true);
      const radios = await client.request<{ radios: unknown[] }>('radios.state');
      expect(Array.isArray(radios.radios)).toBe(true);
      const missing = (method: string, params: object) =>
        expect(client.request(method, 5000, params)).rejects.toMatchObject({ code: 'not-found' });
      await missing('audio.setApp', { key: 'nao-existe', volume: 0.5 });
      await missing('audio.setDevice', { id: 'nao-existe' });
    } finally {
      client.dispose();
    }
  });
});
