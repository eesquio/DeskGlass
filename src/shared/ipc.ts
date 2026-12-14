import type { AppearanceStyle, CustomTheme } from './appearance';
import type { BackupResult } from './backup';
import type { AudioChange, AudioResult, AudioState } from './audio';
import type { CardPatch } from './cards';
import type { PlaceResult } from './places';
import type { AppSettings, CardInstance } from './config';
import type { HardwareState } from './hardware';
import type { LiveState } from './live';
import type { RadioKind, RadioResult, RadioState } from './radios';
import type { SettingsPage } from './settingsPages';
import type { SystemStats } from './systemStats';
import type { WeatherEntries } from './weather';

/** Estado que os renderers enxergam. */
export interface AppSnapshot {
  settings: AppSettings;
  cards: CardInstance[];
  /** Temas próprios do usuário (os prontos estão em shared/appearance.ts). */
  themes: CustomTheme[];
  editMode: boolean;
  /** `config.json` veio de uma versão mais nova do app: nada é gravado. */
  readOnly: boolean;
  dataPath: string;
  /** Falso quando o atalho global do modo de edição não pôde ser registrado. */
  shortcutRegistered: boolean;
  version: string;
}

/** Pedido de confirmação de uma ação destrutiva feita num widget (diálogo nativo). */
export interface ConfirmRequest {
  title: string;
  message: string;
  detail: string;
  /** Rótulo do botão que confirma (ex.: "Apagar"). */
  ok: string;
}

/** Canais requisição/resposta (renderer → principal). */
export interface InvokeChannels {
  'state:get': { args: []; result: AppSnapshot };
  'cards:add': { args: [widgetType: string]; result: string };
  'cards:update': { args: [id: string, patch: CardPatch]; result: void };
  /** Pede confirmação ao usuário; retorna true se o card foi removido. */
  'cards:remove': { args: [id: string]; result: boolean };
  'settings:update': { args: [patch: Partial<AppSettings>]; result: void };
  /** Salva um tema próprio; retorna o id. */
  'themes:save': { args: [name: string, style: AppearanceStyle]; result: string };
  'themes:rename': { args: [id: string, name: string]; result: void };
  /** Pede confirmação; retorna true se o tema foi apagado. */
  'themes:remove': { args: [id: string]; result: boolean };
  /** Pede confirmação; retorna true se o tema foi aplicado a todos os cards. */
  'themes:apply-all': { args: [themeId: string]; result: boolean };
  /** Busca cidades no geocoding do Open-Meteo (rejeita sem conexão). */
  'places:search': { args: [query: string]; result: PlaceResult[] };
  /** Clima das cidades em uso pelos cards. */
  'weather:get': { args: []; result: WeatherEntries };
  /** Última leitura de disco e rede (helper nativo). */
  'system:get': { args: []; result: SystemStats };
  /** Uso e temperatura de CPU e GPU, e memória em uso. */
  'hardware:get': { args: []; result: LiveState<HardwareState> };
  /** Saídas, volume geral e programas com áudio. */
  'audio:get': { args: []; result: LiveState<AudioState> };
  'audio:set-master': { args: [change: AudioChange]; result: AudioResult };
  'audio:set-app': { args: [key: string, change: AudioChange]; result: AudioResult };
  'audio:set-device': { args: [id: string]; result: AudioResult };
  /** Wi-Fi, Bluetooth e modo avião. */
  'radios:get': { args: []; result: LiveState<RadioState> };
  'radios:set': { args: [kind: RadioKind, on: boolean]; result: RadioResult };
  /** Abre uma página das Configurações do Windows (lista fixa). */
  'windows:open-settings': { args: [page: SettingsPage]; result: void };
  /** Documento de conteúdo de um domínio (notas, tarefas...), ex.: `data/notes.json`. */
  'data:get': { args: [domain: string]; result: unknown };
  /** Aplica uma operação ao domínio (validada no principal); retorna o documento novo. */
  'data:mutate': { args: [domain: string, op: unknown]; result: unknown };
  'clipboard:write-text': { args: [text: string]; result: void };
  'clipboard:read-text': { args: []; result: string };
  /** Acrescenta itens ao card (atalhos ganham cópia própria); devolve por que algum não entrou. */
  'shortcuts:add': { args: [cardId: string, targets: NewShortcut[]]; result: ShortcutProblem[] };
  /** Abre o atalho gravado no card (o principal busca o alvo nos dados). */
  'shortcuts:open': { args: [cardId: string, itemId: string]; result: ShortcutOpenResult };
  /** Ícone do Windows para o caminho (data URL), ou null. */
  'shortcuts:icon': { args: [path: string]; result: string | null };
  'shortcuts:exists': { args: [paths: string[]]; result: boolean[] };
  /** Diálogo para escolher um arquivo/programa ou uma pasta; null se cancelado. */
  'shortcuts:pick': { args: [kind: 'file' | 'folder']; result: string | null };
  /** Diálogo de confirmação ("Cancelar" é o padrão); true se o usuário confirmou. */
  'ui:confirm': { args: [request: ConfirmRequest]; result: boolean };
  'ui:set-edit-mode': { args: [on: boolean]; result: void };
  'ui:open-settings': { args: [cardId?: string]; result: void };
  'app:open-data-folder': { args: []; result: void };
  /** Salva tudo num arquivo escolhido pela pessoa. */
  'backup:export': { args: [includeClipboard: boolean]; result: BackupResult };
  /** Troca tudo pelo conteúdo de um arquivo, com confirmação e cópia de segurança antes. */
  'backup:import': { args: []; result: BackupResult };
}

export interface NewShortcut {
  kind: 'path' | 'url';
  target: string;
  label?: string | undefined;
}

/** Já está na lista, não é um alvo aceito ou a lista está cheia. */
export type ShortcutProblem = 'duplicate' | 'invalid' | 'full';

/** Resultado de abrir um atalho (o alvo sumiu ou o Windows não conseguiu abrir). */
export type ShortcutOpenResult = { ok: true } | { ok: false; reason: 'not-found' | 'failed' };

/** Canais só de ida (renderer → principal). */
export interface SendChannels {
  'card:ready': [id: string];
  'card:interactive': [id: string, on: boolean];
  /** O ponteiro está sobre uma área `data-dropzone` (pode ser um arraste de fora). */
  'card:drop-probe': [id: string];
  'card:resize': [id: string, phase: 'start' | 'move' | 'end', dx: number, dy: number];
}

/** Eventos (principal → renderer). */
export interface EventChannels {
  'state:changed': [snapshot: AppSnapshot];
  /** Retomou da suspensão, desbloqueou ou o horário mudou: relógios devem se atualizar. */
  'clock:refresh': [];
  'settings:select-card': [id: string];
  /** A janela do card terminou de carregar (só o host recebe). */
  'card:loaded': [id: string];
  /** O ponteiro saiu do card sem a página perceber. */
  'card:pointer-left': [id: string];
  /** Modo de edição: um arraste de fora entrou no card (ou terminou). */
  'card:incoming-drag': [id: string, on: boolean];
  'weather:changed': [entries: WeatherEntries];
  /** Nova leitura de disco e rede (a cada segundo, só com um card de Disco e rede visível). */
  'system:stats': [stats: SystemStats];
  /** Nova leitura de CPU, GPU e memória (só com um card delas visível). */
  'hardware:changed': [state: LiveState<HardwareState>];
  /** O áudio mudou (só com um card de Volume visível). */
  'audio:changed': [state: LiveState<AudioState>];
  /** Um rádio mudou (só com um card de Atalhos do sistema visível). */
  'radios:changed': [state: LiveState<RadioState>];
  'data:changed': [domain: string, doc: unknown];
  /** Um aviso com som disparou: o host toca o sinal (só ele, mesmo com os cards ocultos). */
  'alert:sound': [];
}

export interface DeskglassApi {
  invoke<K extends keyof InvokeChannels>(
    channel: K,
    ...args: InvokeChannels[K]['args']
  ): Promise<InvokeChannels[K]['result']>;
  send<K extends keyof SendChannels>(channel: K, ...args: SendChannels[K]): void;
  on<K extends keyof EventChannels>(
    channel: K,
    listener: (...args: EventChannels[K]) => void,
  ): () => void;
  /** Caminho de um arquivo solto (drag and drop) na janela. */
  pathForFile(file: File): string;
}

export const INVOKE_CHANNELS = [
  'state:get',
  'cards:add',
  'cards:update',
  'cards:remove',
  'settings:update',
  'themes:save',
  'themes:rename',
  'themes:remove',
  'themes:apply-all',
  'places:search',
  'weather:get',
  'system:get',
  'hardware:get',
  'audio:get',
  'audio:set-master',
  'audio:set-app',
  'audio:set-device',
  'radios:get',
  'radios:set',
  'windows:open-settings',
  'data:get',
  'data:mutate',
  'clipboard:write-text',
  'clipboard:read-text',
  'shortcuts:add',
  'shortcuts:open',
  'shortcuts:icon',
  'shortcuts:exists',
  'shortcuts:pick',
  'ui:confirm',
  'ui:set-edit-mode',
  'ui:open-settings',
  'app:open-data-folder',
  'backup:export',
  'backup:import',
] as const satisfies readonly (keyof InvokeChannels)[];

export const SEND_CHANNELS = [
  'card:ready',
  'card:interactive',
  'card:drop-probe',
  'card:resize',
] as const satisfies readonly (keyof SendChannels)[];

export const EVENT_CHANNELS = [
  'state:changed',
  'clock:refresh',
  'settings:select-card',
  'card:loaded',
  'card:pointer-left',
  'card:incoming-drag',
  'weather:changed',
  'system:stats',
  'hardware:changed',
  'audio:changed',
  'radios:changed',
  'data:changed',
  'alert:sound',
] as const satisfies readonly (keyof EventChannels)[];
