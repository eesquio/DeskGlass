import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  net,
  powerMonitor,
  shell,
  type OpenDialogOptions,
  type WebContents,
} from 'electron';
import { applyCardPatch } from '@shared/cards';
import type { AppSettings } from '@shared/config';
import type { AppSnapshot, EventChannels } from '@shared/ipc';
import { dataDomains } from '@widgets/domains';
import { getManifest } from '@widgets/manifests';
import iconPath from '../../resources/icon.ico?asset&asarUnpack';
import { applyAutostart, launchedAtLogin } from './app/autostart';
import { registerEditShortcut } from './app/shortcuts';
import { createTray } from './app/tray';
import { onTaskbarCreated, onTimeChange } from './desktop/desktopIntegration';
import { watchClipboard } from './desktop/clipboardWatcher';
import { capturesClipboard } from '@widgets/clipboard/main';
import { DisplayService } from './displays/displayService';
import { registerIpc } from './ipc';
import { AppState } from './state/appState';
import { confirmAction } from './app/confirm';
import { createThemeHandlers } from './app/themes';
import { searchPlaces } from './services/places';
import { WeatherService, createWeatherCache } from './services/weatherService';
import { HelperClient } from './services/helper';
import { SystemStatsService } from './services/systemStats';
import { createBackupActions } from './app/backup';
import { createShortcutFiles } from './app/shortcutFiles';
import { AudioCommands } from './services/audioService';
import { createHardwareReader, HARDWARE_EVERY_MS } from './services/hardwareReader';
import { LiveStateService } from './services/liveState';
import { createSetRadio } from './services/radioService';
import type { HardwareState } from '@shared/hardware';
import type { RadioState } from '@shared/radios';
import { groupSessions, type AudioState, type RawAudioState } from '@shared/audio';
import { SETTINGS_PAGES } from '@shared/settingsPages';
import { createShortcutActions } from './services/shortcuts';
import { WidgetDataService, createDomainRepository } from './services/widgetData';
import { AlertScheduler } from './services/alertScheduler';
import { showAlertNotification } from './services/alerts';
import { systemTimeZone } from '@shared/recurrence';
import { weatherLocations } from '@widgets/weather/main';
import { newCard } from './state/cardFactory';
import { createConfigRepository } from './state/configRepository';
import { CardManager } from './windows/cardManager';
import { createHostWindow } from './windows/hostWindow';
import { getSettingsWindow, openSettingsWindow } from './windows/settingsWindow';

// Em desenvolvimento os dados ficam separados dos da versão instalada. Os testes de ponta a ponta
// passam a própria pasta em --user-data-dir.
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir'))
  app.setPath('userData', join(app.getPath('appData'), 'DeskGlass-dev'));
app.setAppUserModelId('com.deskglass.app');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      // Sem isto o processo ficaria vivo sem cards, sem bandeja e sem aviso.
      console.error(error);
      dialog.showErrorBox(
        'DeskGlass não pôde iniciar',
        `${error instanceof Error ? error.message : String(error)}\n\nSeus dados não foram alterados.`,
      );
      app.exit(1);
    });
}

async function start(): Promise<void> {
  const dataDir = app.getPath('userData');
  const firstRun = !existsSync(join(dataDir, 'config.json'));
  const repo = createConfigRepository(dataDir);
  const state = new AppState(repo, await repo.load());
  const displays = new DisplayService();
  const cards = new CardManager(state, displays, {
    pointerLeft: (id) => broadcast('card:pointer-left', id),
    incomingDrag: (id, on) => broadcast('card:incoming-drag', id, on),
  });
  let shortcutRegistered = true;

  const snapshot = (): AppSnapshot => ({
    settings: state.settings,
    cards: [...state.cards],
    themes: [...state.themes],
    editMode: state.editMode,
    readOnly: state.readOnly,
    dataPath: dataDir,
    shortcutRegistered,
    version: app.getVersion(),
  });

  const host = createHostWindow(
    (id, win) => cards.adopt(id, win),
    (id) => getManifest(state.card(id)?.widgetType ?? '')?.needsKeyboard === true,
  );

  function broadcast<K extends keyof EventChannels>(channel: K, ...args: EventChannels[K]): void {
    for (const win of [host, getSettingsWindow()]) {
      if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
    }
  }

  // Avisos com hora marcada (lembretes, fim de timer): funcionam mesmo com os cards ocultos.
  // Criado antes dos dados (que o avisam a cada mudança); só começa em alerts.start().
  const alertContext = () => ({ cards: state.cards, timeZone: systemTimeZone(), now: Date.now() });
  const alerts = new AlertScheduler({
    collect: () =>
      widgetData.list().flatMap((domain) =>
        domain.alerts
          ? domain.alerts(widgetData.get(domain.id), alertContext()).map((alert) => ({
              domain: domain.id,
              alert,
            }))
          : [],
      ),
    fire: (domainId, key, firedAt) => {
      const domain = widgetData.list().find((d) => d.id === domainId);
      if (!domain?.fire) return;
      const fire = domain.fire.bind(domain);
      widgetData.update(domainId, (doc) => fire(doc, key, firedAt, alertContext()));
      // Gravado na hora: se o app cair logo depois, o aviso não se repete.
      void widgetData.flush();
    },
    notify: (alert, lateMs) => {
      showAlertNotification(alert, lateMs, iconPath, () => openSettings(alert.cardId));
      if (alert.sound) playAlertSound();
    },
  });

  // Avisos atrasados disparam logo na abertura, antes de o host carregar: o som espera por ele.
  function playAlertSound(): void {
    if (host.isDestroyed()) return;
    const contents = host.webContents;
    if (contents.isLoading()) contents.once('did-finish-load', () => contents.send('alert:sound'));
    else contents.send('alert:sound');
  }

  // Conteúdo dos widgets (notas, tarefas...): um arquivo por domínio em data/.
  const widgetData = new WidgetDataService({
    domains: dataDomains,
    createRepo: (domain) => createDomainRepository(dataDir, domain),
    onChange: (domain, doc) => {
      broadcast('data:changed', domain, doc);
      alerts.reschedule();
    },
  });
  await widgetData.init();

  // Clima: uma requisição por cidade em uso, pausada com os cards ocultos.
  const weather = new WeatherService({
    fetchFn: net.fetch,
    cache: createWeatherCache(dataDir),
    onChange: (entries) => broadcast('weather:changed', entries),
  });
  await weather.init();
  const syncWeather = () => {
    weather.setActive(state.settings.cardsVisible);
    weather.setLocations(weatherLocations(state.cards));
  };
  syncWeather();

  // Helper nativo (disco e rede, CPU/GPU/memória, volume e rádios): iniciado no primeiro pedido.
  const helper = new HelperClient({
    executable: join(app.getAppPath(), 'resources', 'native', 'deskglass-helper.exe').replace(
      'app.asar',
      'app.asar.unpacked',
    ),
    logger: console,
  });
  const systemStats = new SystemStatsService({
    helper,
    onUpdate: (stats) => broadcast('system:stats', stats),
    logger: console,
  });
  const syncSystemStats = () =>
    systemStats.setActive(
      state.settings.cardsVisible && state.cards.some((c) => c.widgetType === 'disknet'),
    );
  syncSystemStats();

  // Volume por aplicativo: relê a cada segundo (o volume também muda fora do app).
  const audio = new LiveStateService<AudioState>({
    read: async () => {
      const { devices, master, sessions } = await helper.request<RawAudioState>('audio.state');
      return { devices, master, apps: groupSessions(sessions) };
    },
    everyMs: 1000,
    onUpdate: (next) => broadcast('audio:changed', next),
    logger: console,
  });
  const audioCommands = new AudioCommands(helper, {
    // Uma leitura começada antes do comando traria o valor antigo de volta à tela.
    onStart: () => audio.invalidate(),
    onIdle: () => audio.refresh(),
  });
  const hasVisibleCard = (type: string) =>
    state.settings.cardsVisible && state.cards.some((c) => c.widgetType === type);
  const syncAudio = () => audio.setActive(hasVisibleCard('volume'));
  syncAudio();

  // CPU, GPU e memória.
  const hardware = new LiveStateService<HardwareState>({
    read: createHardwareReader(helper),
    everyMs: HARDWARE_EVERY_MS,
    onUpdate: (next) => broadcast('hardware:changed', next),
    logger: console,
  });
  const syncHardware = () => hardware.setActive(hasVisibleCard('hardware'));
  syncHardware();

  // Atalhos do sistema: o Wi-Fi e o Bluetooth também podem ser trocados fora do app.
  const radios = new LiveStateService<RadioState>({
    read: () => helper.request<RadioState>('radios.state'),
    everyMs: 3000,
    onUpdate: (next) => broadcast('radios:changed', next),
    logger: console,
  });
  const setRadio = createSetRadio(helper, radios);
  const syncRadios = () => radios.setActive(hasVisibleCard('systoggles'));
  syncRadios();

  // Atalhos rápidos: o principal abre o alvo gravado nos dados (nunca um caminho da tela).
  const shortcutActions = createShortcutActions({
    getDoc: () => widgetData.get('shortcuts'),
    exists: (path) =>
      stat(path).then(
        () => true,
        () => false,
      ),
    openPath: (path) => shell.openPath(path),
    openExternal: (url) => shell.openExternal(url),
    ...createShortcutFiles(dataDir, helper),
    mutate: (cardId, op) => void widgetData.mutate('shortcuts', { cardId, op }),
  });
  const adoptShortcutCopies = () =>
    shortcutActions
      .adoptCopies()
      .catch((error: unknown) => console.warn('Cópia dos atalhos não guardada', error));
  void adoptShortcutCopies();

  // Histórico da área de transferência: observa só enquanto existir um card de histórico.
  let stopClipboard: (() => void) | null = null;
  const syncClipboard = () => {
    const on = capturesClipboard(state.cards);
    if (on && !stopClipboard) {
      stopClipboard = watchClipboard(
        host,
        (text) => {
          try {
            widgetData.mutate('clipboard', { type: 'capture', text });
          } catch (error) {
            // Ex.: texto gigante (acima do teto do IPC): simplesmente não entra.
            console.warn('Cópia não registrada no histórico', error);
          }
        },
        (error) => console.warn('Falha ao ler a área de transferência', error),
      );
    } else if (!on && stopClipboard) {
      stopClipboard();
      stopClipboard = null;
    }
  };
  syncClipboard();

  state.on('changed', () => {
    cards.sync();
    syncWeather();
    syncSystemStats();
    syncAudio();
    syncHardware();
    syncRadios();
    syncClipboard();
    alerts.reschedule();
    broadcast('state:changed', snapshot());
  });

  function addCard(widgetType: string): string {
    const card = newCard(
      widgetType,
      state.cards.length,
      displays.current(),
      state.settings.defaultThemeId,
    );
    state.addCard(card);
    return card.id;
  }

  async function confirmRemove(requester: WebContents, id: string): Promise<boolean> {
    const card = state.card(id);
    if (!card) return false;
    const name = getManifest(card.widgetType)?.name ?? card.widgetType;
    const content = widgetData.describeCard(id, state.cards);
    const detail = content.length
      ? `Será apagado junto com ele: ${content.join(', ')}. Esta ação não pode ser desfeita.`
      : 'As configurações deste card serão apagadas. Esta ação não pode ser desfeita.';
    const ok = await confirmAction(
      requester,
      'Remover card',
      `Remover o card “${name}”?`,
      detail,
      'Remover',
    );
    if (!ok || !state.card(id)) return false;
    const cardsBefore = state.cards;
    state.removeCard(id);
    widgetData.removeCard(id, cardsBefore);
    return true;
  }

  function openSettings(cardId?: string): void {
    openSettingsWindow(iconPath, (win) => {
      win.webContents.send('state:changed', snapshot());
      if (cardId) win.webContents.send('settings:select-card', cardId);
    });
  }

  function setEditMode(on: boolean): void {
    // Entrar no modo de edição com os cards ocultos não faria sentido: mostra-os.
    if (on && !state.settings.cardsVisible) state.updateSettings({ cardsVisible: true });
    state.setEditMode(on);
  }

  function applyShortcut(): void {
    shortcutRegistered = registerEditShortcut(state.settings.editShortcut, () =>
      setEditMode(!state.editMode),
    );
  }

  function updateSettings(patch: Partial<AppSettings>): void {
    const before = state.settings;
    state.updateSettings(patch);
    if (patch.autostart !== undefined && patch.autostart !== before.autostart) {
      applyAutostart(patch.autostart);
    }
    if (patch.editShortcut !== undefined && patch.editShortcut !== before.editShortcut) {
      applyShortcut();
      broadcast('state:changed', snapshot());
    }
  }

  const backupFor = createBackupActions({
    dataDir,
    state,
    widgetData,
    // Nada dispara com os dados pela metade.
    pauseAlerts: () => alerts.stop(),
    onRestored: () => {
      applyAutostart(state.settings.autostart);
      applyShortcut();
      cards.relayoutAll();
      alerts.start();
      broadcast('state:changed', snapshot());
    },
  });

  // Só o host (que também desenha os cards) e a janela de configurações falam IPC.
  const isTrusted = (event: { sender: WebContents }) =>
    event.sender === host.webContents || event.sender === getSettingsWindow()?.webContents;

  registerIpc(
    {
      'state:get': () => snapshot(),
      'cards:add': (_e, widgetType) => {
        const id = addCard(widgetType);
        setEditMode(true);
        return id;
      },
      'cards:update': (_e, id, patch) => {
        const before = state.card(id);
        state.updateCard(id, (c) => applyCardPatch(c, patch));
        // Trocar de modelo aplica o tamanho sugerido por ele (o analógico é quadrado, etc.).
        if (before && patch.layout && patch.layout !== before.layout) {
          const layout = getManifest(before.widgetType)?.layouts.find((l) => l.id === patch.layout);
          if (layout?.size) cards.resizeTo(id, layout.size);
        }
      },
      'cards:remove': (e, id) => confirmRemove(e.sender, id),
      'settings:update': (_e, patch) => updateSettings(patch),
      ...createThemeHandlers(state),
      'places:search': (_e, query) => searchPlaces(net.fetch, query),
      'weather:get': () => weather.entries(),
      'system:get': () => systemStats.get(),
      'hardware:get': () => hardware.get(),
      'audio:get': () => audio.get(),
      'audio:set-master': (_e, change) => audioCommands.setMaster(change),
      'audio:set-app': (_e, key, change) => audioCommands.setApp(key, change),
      'audio:set-device': (_e, id) => audioCommands.setDevice(id),
      'radios:get': () => radios.get(),
      'radios:set': (_e, kind, on) => setRadio(kind, on),
      'windows:open-settings': (_e, page) => shell.openExternal(SETTINGS_PAGES[page]),
      'data:get': (_e, domain) => widgetData.get(domain),
      'data:mutate': (_e, domain, op) => widgetData.mutate(domain, op),
      'clipboard:write-text': (_e, text) => clipboard.writeText(text),
      'clipboard:read-text': () => clipboard.readText(),
      'shortcuts:add': (_e, cardId, targets) => shortcutActions.add(cardId, targets),
      'shortcuts:open': (_e, cardId, itemId) => shortcutActions.open(cardId, itemId),
      'shortcuts:icon': (_e, path) => shortcutActions.icon(path),
      'shortcuts:exists': (_e, paths) => shortcutActions.exists(paths),
      'shortcuts:pick': async (e, kind) => {
        const owner = BrowserWindow.fromWebContents(e.sender);
        const options: OpenDialogOptions = {
          title: kind === 'folder' ? 'Escolher pasta' : 'Escolher arquivo ou programa',
          properties: [kind === 'folder' ? 'openDirectory' : 'openFile'],
        };
        const result = owner
          ? await dialog.showOpenDialog(owner, options)
          : await dialog.showOpenDialog(options);
        return result.canceled ? null : (result.filePaths[0] ?? null);
      },
      'ui:confirm': (e, r) => confirmAction(e.sender, r.title, r.message, r.detail, r.ok),
      'ui:set-edit-mode': (_e, on) => setEditMode(on),
      'ui:open-settings': (_e, cardId) => openSettings(cardId),
      'app:open-data-folder': () => void shell.openPath(dataDir),
      'backup:export': (e, includeClipboard) => backupFor(e.sender).export(includeClipboard),
      'backup:import': (e) => backupFor(e.sender).import(),
    },
    {
      'card:ready': (_e, id) => cards.markReady(id),
      'card:interactive': (_e, id, on) => cards.setInteractive(id, on),
      'card:drop-probe': (_e, id) => cards.probeDrop(id),
      'card:resize': (_e, id, phase, dx, dy) => cards.resize(id, phase, dx, dy),
    },
    isTrusted,
  );

  displays.start();
  displays.on('changed', () => cards.relayoutAll());

  const refreshDesktop = () => {
    // Logo após o evento o Windows ainda está restaurando a sessão/área de trabalho.
    setTimeout(() => {
      cards.reattachAll();
      cards.relayoutAll();
      // Se o Windows destruiu janelas de card (ex.: junto com o Explorer), o host as reabre.
      broadcast('state:changed', snapshot());
      broadcast('clock:refresh');
      weather.wake();
    }, 1500);
    alerts.wake();
  };
  powerMonitor.on('resume', refreshDesktop);
  powerMonitor.on('unlock-screen', refreshDesktop);
  onTaskbarCreated(host, refreshDesktop);
  onTimeChange(host, () => {
    broadcast('clock:refresh');
    alerts.wake();
  });

  applyShortcut();
  applyAutostart(state.settings.autostart);
  createTray(iconPath, state, {
    toggleVisible: () => updateSettings({ cardsVisible: !state.settings.cardsVisible }),
    toggleEditMode: () => setEditMode(!state.editMode),
    addWidget: (type) => {
      addCard(type);
      setEditMode(true);
    },
    openSettings: () => openSettings(),
    quit: () => app.quit(),
  });

  if (firstRun && state.cards.length === 0) {
    for (const type of ['clock', 'date']) if (getManifest(type)) addCard(type);
  }
  // Aberto pelo usuário (menu Iniciar, instalador): mostra as configurações. No logon, só os cards.
  if (!launchedAtLogin()) openSettings();

  alerts.start();

  app.on('second-instance', () => openSettings());
  app.on('window-all-closed', () => {
    // App de bandeja: continua rodando sem janelas visíveis.
  });

  let flushed = false;
  app.on('before-quit', (event) => {
    if (flushed) return;
    event.preventDefault();
    weather.dispose();
    systemStats.dispose();
    audio.dispose();
    hardware.dispose();
    radios.dispose();
    stopClipboard?.();
    helper.dispose();
    alerts.stop();
    void Promise.allSettled([state.flush(), weather.flush(), widgetData.flush()]).finally(() => {
      flushed = true;
      app.quit();
    });
  });
}
