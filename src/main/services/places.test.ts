import { describe, expect, it, vi } from 'vitest';
import { geocodingUrl, parseGeocoding, searchPlaces } from './places';

/** Trecho real de resposta do geocoding do Open-Meteo. */
const response = {
  results: [
    {
      id: 3448439,
      name: 'São Paulo',
      latitude: -23.5475,
      longitude: -46.63611,
      elevation: 769,
      feature_code: 'PPLA',
      country_code: 'BR',
      timezone: 'America/Sao_Paulo',
      population: 10021295,
      country: 'Brasil',
      admin1: 'São Paulo',
    },
    { id: 1, name: 'Sem fuso', latitude: 0, longitude: 0, country: 'X' },
  ],
  generationtime_ms: 0.8,
};

describe('geocoding', () => {
  it('monta a URL com a busca codificada, em português', () => {
    const url = new URL(geocodingUrl('São Paulo'));
    expect(url.host).toBe('geocoding-api.open-meteo.com');
    expect(url.searchParams.get('name')).toBe('São Paulo');
    expect(url.searchParams.get('language')).toBe('pt');
    expect(url.searchParams.get('count')).toBe('8');
  });

  it('converte os resultados e descarta os sem fuso horário', () => {
    expect(parseGeocoding(response)).toEqual([
      {
        name: 'São Paulo',
        admin: 'São Paulo',
        country: 'Brasil',
        latitude: -23.5475,
        longitude: -46.63611,
        timeZone: 'America/Sao_Paulo',
      },
    ]);
  });

  it('nenhum resultado vira lista vazia; formato inválido é erro', () => {
    expect(parseGeocoding({ generationtime_ms: 1 })).toEqual([]);
    expect(() => parseGeocoding({ results: 'x' })).toThrow();
  });

  it('busca curta demais não chama a rede', async () => {
    const fetchFn = vi.fn();
    await expect(searchPlaces(fetchFn, ' a ')).resolves.toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('busca chama o geocoding e devolve os lugares', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => response });
    const places = await searchPlaces(fetchFn, 'São Paulo');
    expect(places).toHaveLength(1);
    expect(String(fetchFn.mock.calls[0]?.[0])).toContain('geocoding-api.open-meteo.com');
  });
});
