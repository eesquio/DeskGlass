import { describe, expect, it, vi } from 'vitest';
import { NetworkError, assertAllowedUrl, fetchJson } from './http';

describe('assertAllowedUrl', () => {
  it('aceita só HTTPS nos hosts do Open-Meteo', () => {
    expect(assertAllowedUrl('https://api.open-meteo.com/v1/forecast?x=1').host).toBe(
      'api.open-meteo.com',
    );
    expect(assertAllowedUrl('https://geocoding-api.open-meteo.com/v1/search').host).toBe(
      'geocoding-api.open-meteo.com',
    );
  });

  it.each([
    'http://api.open-meteo.com/v1/forecast',
    'https://example.com/',
    'https://api.open-meteo.com.evil.com/',
    'https://api.open-meteo.com@evil.com/',
    'https://open-meteo.com/',
    'file:///C:/Windows/win.ini',
    'não é url',
  ])('recusa %s', (url) => {
    expect(() => assertAllowedUrl(url)).toThrow();
  });
});

describe('fetchJson', () => {
  it('nunca chama a rede para host não permitido', async () => {
    const fetchFn = vi.fn();
    await expect(fetchJson(fetchFn, 'https://example.com/')).rejects.toThrow();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('erro HTTP vira exceção com o código', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });
    await expect(fetchJson(fetchFn, 'https://api.open-meteo.com/v1/forecast')).rejects.toThrow(
      '503',
    );
  });

  it('devolve o JSON', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ a: 1 }) });
    await expect(fetchJson(fetchFn, 'https://api.open-meteo.com/v1/forecast')).resolves.toEqual({
      a: 1,
    });
  });
});

describe('NetworkError', () => {
  it('falha antes da resposta vira NetworkError; HTTP e JSON inválido não', async () => {
    const down = vi.fn().mockRejectedValue(new TypeError('net::ERR_INTERNET_DISCONNECTED'));
    await expect(fetchJson(down, 'https://api.open-meteo.com/x')).rejects.toBeInstanceOf(
      NetworkError,
    );
    const http = vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    await expect(fetchJson(http, 'https://api.open-meteo.com/x')).rejects.not.toBeInstanceOf(
      NetworkError,
    );
    const garbage = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('Unexpected token <')),
    });
    await expect(fetchJson(garbage, 'https://api.open-meteo.com/x')).rejects.toBeInstanceOf(
      SyntaxError,
    );
  });
});
