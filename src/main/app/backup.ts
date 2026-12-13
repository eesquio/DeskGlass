import { readFile, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { app, BrowserWindow, dialog, type WebContents } from 'electron';
import { configSchema } from '@shared/config';
import { systemTimeZone } from '@shared/recurrence';
import { CLIPBOARD_WIDGET } from '@widgets/clipboard/main';
import { parseBackup, serializeBackup, settleAlerts, type Backup } from '../services/backupFile';
import { createBackupService, FileTooBigError } from '../services/backupService';
import type { WidgetDataService } from '../services/widgetData';
import type { AppState } from '../state/appState';
import { configSpec } from '../state/configRepository';
import { atomicWriteFile } from '../storage/atomicWrite';
import { timestamp } from '../storage/backups';
import { confirmAction } from './confirm';

const FILTERS = [{ name: 'Backup do DeskGlass', extensions: ['deskglass'] }];
const MAX_BYTES = 200 * 1024 * 1024;
const SAFETY_PREFIX = 'antes-da-restauracao-';
const KEEP_SAFETY = 5;

interface Deps {
  dataDir: string;
  state: AppState;
  widgetData: WidgetDataService;
  pauseAlerts(): void;
  /** Reaplica o que depende da configuração (atalho, início com o Windows, posições). */
  onRestored(): void;
}

/** Exportar e importar, com os diálogos presos à janela que pediu. */
export function createBackupActions({ dataDir, state, widgetData, pauseAlerts, onRestored }: Deps) {
  let requester: WebContents;
  const owner = () => BrowserWindow.fromWebContents(requester);

  async function apply(backup: Backup): Promise<void> {
    const config = configSchema.parse(backup.config);
    const ctx = { cards: config.cards, timeZone: systemTimeZone(), now: Date.now() };
    const docs = widgetData
      .list()
      .filter((domain) => domain.id in backup.data)
      .map((domain) => [domain.id, settleAlerts(domain, backup.data[domain.id], ctx)] as const);
    pauseAlerts();
    try {
      // Os dados antes dos cards: um card nunca aparece sem o conteúdo dele.
      for (const [id, doc] of docs) widgetData.update(id, () => doc);
      state.replace(config);
      await Promise.all([widgetData.flush(), state.flush()]);
    } finally {
      onRestored();
    }
  }

  async function write(path: string, text: string): Promise<void> {
    await atomicWriteFile(path, text);
    const dir = join(dataDir, 'backups');
    if (!path.startsWith(join(dir, SAFETY_PREFIX))) return;
    const old = (await readdir(dir)).filter((name) => name.startsWith(SAFETY_PREFIX)).sort();
    await Promise.all(
      old.slice(0, -KEEP_SAFETY).map((name) => rm(join(dir, name), { force: true })),
    );
  }

  const service = createBackupService({
    isReadOnly: () => state.readOnly || widgetData.readOnly,
    pickSave: async () => {
      const name = `DeskGlass ${timestamp(new Date()).slice(0, 8)}.deskglass`;
      const options = {
        title: 'Exportar backup',
        defaultPath: join(app.getPath('documents'), name),
        filters: FILTERS,
      };
      const parent = owner();
      const { canceled, filePath } = parent
        ? await dialog.showSaveDialog(parent, options)
        : await dialog.showSaveDialog(options);
      return canceled || !filePath ? null : filePath;
    },
    pickOpen: async () => {
      const options = {
        title: 'Importar backup',
        filters: FILTERS,
        properties: ['openFile' as const],
      };
      const parent = owner();
      const { canceled, filePaths } = parent
        ? await dialog.showOpenDialog(parent, options)
        : await dialog.showOpenDialog(options);
      return canceled ? null : (filePaths[0] ?? null);
    },
    read: async (path) => {
      if ((await stat(path)).size > MAX_BYTES) throw new FileTooBigError();
      return readFile(path, 'utf8');
    },
    write,
    serialize: (includeClipboard) =>
      serializeBackup({
        appVersion: app.getVersion(),
        createdAt: Date.now(),
        config: state.document,
        data: Object.fromEntries(
          widgetData
            .list()
            .filter((domain) => includeClipboard || domain.id !== CLIPBOARD_WIDGET)
            .map((domain) => [domain.id, widgetData.get(domain.id)]),
        ),
      }),
    parse: (text) => parseBackup(text, { config: configSpec, domains: widgetData.list() }),
    confirm: (backup) => {
      const count = configSchema.parse(backup.config).cards.length;
      const when = new Date(backup.createdAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
      const clipboard =
        CLIPBOARD_WIDGET in backup.data
          ? ' O histórico da área de transferência atual também será substituído, e ele não entra na cópia.'
          : '';
      return confirmAction(
        requester,
        'Importar backup',
        'Substituir tudo pelo conteúdo deste backup?',
        `Backup de ${when}, com ${count} ${count === 1 ? 'card' : 'cards'} (DeskGlass ${backup.appVersion}).\n\n` +
          'Os cards, temas, configurações, notas, tarefas e lembretes atuais serão substituídos. ' +
          `Antes disso, uma cópia do que existe agora fica na pasta de dados, em "backups".${clipboard}`,
        'Substituir',
      );
    },
    safetyPath: () =>
      join(dataDir, 'backups', `${SAFETY_PREFIX}${timestamp(new Date())}.deskglass`),
    apply,
    logger: console,
  });

  return (sender: WebContents) => {
    requester = sender;
    return service;
  };
}
