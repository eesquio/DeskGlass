/** Áudio do Windows: saídas, volume geral e por programa. Volumes vão de 0 a 1. */

export interface AudioDevice {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface AudioLevel {
  volume: number;
  muted: boolean;
}

/** Uma sessão de áudio como o helper a lê (um programa pode ter várias). */
export interface RawAudioSession extends AudioLevel {
  /** Identifica o programa (caminho do executável em minúsculas, "system" ou "pid:N"). */
  key: string;
  name: string;
  path: string | null;
  /** Tocando agora. */
  active: boolean;
  /** Sons do próprio Windows. */
  system: boolean;
}

export interface RawAudioState {
  devices: AudioDevice[];
  /** null sem nenhuma saída ligada. */
  master: AudioLevel | null;
  sessions: RawAudioSession[];
}

export type AudioApp = RawAudioSession;

export interface AudioState {
  devices: AudioDevice[];
  master: AudioLevel | null;
  apps: AudioApp[];
}

/** Mudança de volume e/ou mudo. */
export interface AudioChange {
  volume?: number | undefined;
  muted?: boolean | undefined;
}

export type AudioResult = { ok: true } | { ok: false; reason: 'not-found' | 'failed' };

function merge(sessions: RawAudioSession[]): AudioApp {
  const first = sessions[0]!;
  const active = sessions.filter((s) => s.active);
  // Uma sessão parada com outro volume não deve aparecer no lugar da que está tocando.
  const shown = active.length ? active : sessions;
  const name = first.system ? 'Sons do sistema' : first.name.trim() || 'Programa desconhecido';
  return {
    ...first,
    name,
    active: active.length > 0,
    volume: Math.max(...shown.map((s) => s.volume)),
    muted: shown.every((s) => s.muted),
  };
}

/**
 * Um item por programa, em ordem alfabética e com os sons do sistema no fim. A ordem não depende
 * de quem está tocando: um item não pode pular sob o mouse.
 */
export function groupSessions(sessions: readonly RawAudioSession[]): AudioApp[] {
  const byKey = new Map<string, RawAudioSession[]>();
  for (const s of sessions) byKey.set(s.key, [...(byKey.get(s.key) ?? []), s]);
  return [...byKey.values()]
    .map(merge)
    .sort(
      (a, b) =>
        Number(a.system) - Number(b.system) ||
        a.name.localeCompare(b.name, 'pt-BR') ||
        a.key.localeCompare(b.key),
    );
}
