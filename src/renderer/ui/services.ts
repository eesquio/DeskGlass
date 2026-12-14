import { useSyncExternalStore } from 'react';
import {
  weatherKey,
  type WeatherEntries,
  type WeatherEntry,
  type WeatherLocation,
} from '@shared/weather';
import type { NewShortcut, ShortcutProblem } from '@shared/ipc';
import type { PlaceResult } from '@shared/places';
import type { SettingsPage } from '@shared/settingsPages';

/**
 * Serviços do processo principal disponíveis aos widgets (a rede só existe lá).
 * Widgets usam estas funções em vez de falar com `window.deskglass` diretamente.
 */
const api = window.deskglass;

/** Busca cidades pelo nome (geocoding do Open-Meteo). Rejeita sem conexão. */
export function searchPlaces(query: string): Promise<PlaceResult[]> {
  return api.invoke('places:search', query);
}

/** Abre as configurações já no card (ex.: "Escolher cidade" num card de clima). */
export function openCardSettings(cardId: string): void {
  void api.invoke('ui:open-settings', cardId);
}

// ---------- Clima ----------

let weather: WeatherEntries = {};
let weatherVersion = 0;
const weatherListeners = new Set<() => void>();
let weatherStarted = false;

function setWeather(next: WeatherEntries): void {
  weather = next;
  weatherVersion++;
  for (const listener of weatherListeners) listener();
}

function subscribeWeather(listener: () => void): () => void {
  if (!weatherStarted) {
    weatherStarted = true;
    api.on('weather:changed', setWeather);
    const before = weatherVersion;
    void api.invoke('weather:get').then((initial) => {
      // Um evento que chegou antes da resposta é mais novo do que ela.
      if (weatherVersion === before) setWeather(initial);
    });
  }
  weatherListeners.add(listener);
  return () => weatherListeners.delete(listener);
}

/** Clima da cidade (atualizado pelo processo principal); null se ainda não há registro. */
export function useWeather(location: WeatherLocation | null): WeatherEntry | null {
  const entries = useSyncExternalStore(subscribeWeather, () => weather);
  return location ? (entries[weatherKey(location)] ?? null) : null;
}

// ---------- Atalhos rápidos ----------

/** Abre um atalho gravado no card (o principal busca o alvo nos dados). */
export function addShortcuts(cardId: string, targets: NewShortcut[]): Promise<ShortcutProblem[]> {
  return api.invoke('shortcuts:add', cardId, targets);
}

export function openShortcut(cardId: string, itemId: string) {
  return api.invoke('shortcuts:open', cardId, itemId);
}

const icons = new Map<string, Promise<string | null>>();

/** Ícone do Windows para o caminho (data URL), em cache por documento. */
export function shortcutIcon(path: string): Promise<string | null> {
  let icon = icons.get(path);
  if (!icon) {
    icon = api.invoke('shortcuts:icon', path).catch(() => null);
    icons.set(path, icon);
    // Sem ícone agora (arquivo sumido) não quer dizer sem ícone para sempre.
    void icon.then((found) => found ?? icons.delete(path));
  }
  return icon;
}

export function shortcutsExist(paths: string[]): Promise<boolean[]> {
  return api.invoke('shortcuts:exists', paths);
}

/** Diálogo do Windows para escolher um arquivo/programa ou uma pasta. */
export function pickPath(kind: 'file' | 'folder'): Promise<string | null> {
  return api.invoke('shortcuts:pick', kind);
}

/** Caminho no disco de um arquivo solto na janela ('' se não vier do disco). */
export function pathForFile(file: File): string {
  return api.pathForFile(file);
}

// ---------- Windows ----------

/** Abre uma página das Configurações do Windows. */
export function openWindowsSettings(page: SettingsPage): void {
  void api.invoke('windows:open-settings', page);
}
