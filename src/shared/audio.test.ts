import { describe, expect, it } from 'vitest';
import { groupSessions, type RawAudioSession } from './audio';

const session = (key: string, change: Partial<RawAudioSession> = {}): RawAudioSession => ({
  key,
  name: key,
  path: `C:\\${key}.exe`,
  active: false,
  system: false,
  volume: 1,
  muted: false,
  ...change,
});

describe('groupSessions', () => {
  it('junta as sessões do mesmo programa', () => {
    const apps = groupSessions([
      session('steam', { volume: 0.4, muted: true }),
      session('steam', { volume: 0.7 }),
    ]);
    expect(apps).toHaveLength(1);
    expect(apps[0]).toMatchObject({ key: 'steam', volume: 0.7, muted: false, active: false });
  });

  it('o volume mostrado é o das sessões que estão tocando', () => {
    const [app] = groupSessions([
      session('edge', { volume: 1, muted: true }),
      session('edge', { volume: 0.3, active: true }),
    ]);
    expect(app).toMatchObject({ volume: 0.3, muted: false, active: true });
  });

  it('ordem alfabética sem depender de quem toca; sons do sistema por último e com nome', () => {
    const apps = groupSessions([
      session('system', { system: true, name: '', path: null }),
      session('zoom', { active: true }),
      session('Élan'),
      session('discord'),
    ]);
    expect(apps.map((a) => a.name)).toEqual(['discord', 'Élan', 'zoom', 'Sons do sistema']);
  });

  it('programa sem nome legível ganha um nome genérico', () => {
    expect(groupSessions([session('pid:42', { name: ' ', path: null })])[0]!.name).toBe(
      'Programa desconhecido',
    );
  });
});
