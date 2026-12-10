/**
 * Único ponto de saída para a rede. Regra do projeto: só o Open-Meteo, só por HTTPS, só a
 * partir do processo principal. Nenhum outro host passa daqui.
 */

export const ALLOWED_HOSTS: readonly string[] = [
  'api.open-meteo.com',
  'geocoding-api.open-meteo.com',
];

/** Mínimo de `fetch` que usamos (o do Electron, `net.fetch`, respeita o proxy do sistema). */
export type FetchFn = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export function assertAllowedUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`URL inválida: ${url}`);
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error(`Acesso de rede não permitido: ${parsed.protocol}//${parsed.host}`);
  }
  if (!ALLOWED_HOSTS.includes(parsed.hostname)) {
    throw new Error(`Acesso de rede não permitido: ${parsed.hostname}`);
  }
  return parsed;
}

/** A requisição não chegou ao servidor (sem internet, DNS, tempo esgotado). */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super(`Sem conexão: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = 'NetworkError';
  }
}

export async function fetchJson(
  fetchFn: FetchFn,
  url: string,
  timeoutMs = 10_000,
): Promise<unknown> {
  const allowed = assertAllowedUrl(url);
  let response: Awaited<ReturnType<FetchFn>>;
  try {
    response = await fetchFn(allowed.toString(), { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    throw new NetworkError(error);
  }
  if (!response.ok) throw new Error(`Open-Meteo respondeu HTTP ${response.status}`);
  return response.json();
}
