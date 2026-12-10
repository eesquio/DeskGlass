import { describe, expect, it } from 'vitest';
import type { CardInstance } from '@shared/config';
import { weatherLocations } from './main';

const card = (widgetType: string, config: unknown) => ({ widgetType, config }) as CardInstance;

describe('weatherLocations', () => {
  it('só cards de clima com cidade escolhida e configuração válida', () => {
    const sp = { name: 'São Paulo', detail: 'Brasil', latitude: -23.5, longitude: -46.6 };
    expect(
      weatherLocations([
        card('weather', { location: sp, unit: 'c' }),
        card('weather', { location: null, unit: 'c' }),
        card('weather', { location: { ...sp, latitude: 500 }, unit: 'c' }),
        card('clock', { location: sp }),
      ]),
    ).toEqual([{ latitude: -23.5, longitude: -46.6 }]);
  });
});
