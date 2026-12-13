import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import electronPath from 'electron';
import { _electron, type ElectronApplication, type Page } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');

export interface RunningApp {
  electron: ElectronApplication;
  settings: Page;
  dataDir: string;
  /** Erros de qualquer janela (exceções e console.error). */
  errors: string[];
  /** Endereços http(s) que o app tentou acessar. Nenhum sai de verdade. */
  requests(): Promise<string[]>;
  card(id: string): Promise<CardWindow>;
  json<T>(file: string): Promise<T>;
  /** Fecha como o menu "Sair" (grava tudo). */
  quit(): Promise<void>;
  /** Derruba o processo, como numa queda de energia. */
  kill(): Promise<void>;
}

/**
 * Janela de um card, acessada pelo processo principal: o Playwright às vezes não consegue se ligar
 * a uma janela `about:blank` recém-aberta.
 */
export interface CardWindow {
  /** Avalia uma expressão JavaScript no documento do card. */
  run<T>(expression: string): Promise<T>;
  text(): Promise<string>;
  waitFor(selector: string): Promise<void>;
  /** Digita no campo (de verdade, pelo Chromium) e sai dele. */
  type(selector: string, text: string): Promise<void>;
}

async function openCard(electron: ElectronApplication, id: string): Promise<CardWindow> {
  const title = `DeskGlass card ${id}`;
  const run = <T>(expression: string): Promise<T> =>
    electron.evaluate(
      ({ BrowserWindow }, [t, code]) => {
        const win = BrowserWindow.getAllWindows().find((w) => w.getTitle() === t);
        if (!win) throw new Error(`Sem janela: ${t}`);
        return win.webContents.executeJavaScript(code) as Promise<unknown>;
      },
      [title, expression] as const,
    ) as Promise<T>;
  const card: CardWindow = {
    run,
    text: () => run('document.body.innerText'),
    waitFor: async (selector) => {
      await waitFor(`${selector} em ${title}`, () =>
        run<boolean>(`document.querySelector(${JSON.stringify(selector)}) !== null`),
      );
    },
    type: async (selector, text) => {
      await card.waitFor(selector);
      const field = `document.querySelector(${JSON.stringify(selector)})`;
      await run(`${field}.focus(), ${field}.select()`);
      await electron.evaluate(
        async ({ BrowserWindow }, [t, value]) => {
          const win = BrowserWindow.getAllWindows().find((w) => w.getTitle() === t);
          await win?.webContents.insertText(value);
        },
        [title, text] as const,
      );
      await run(`${field}.blur()`);
    },
  };
  await waitFor(title, () =>
    electron.evaluate(
      ({ BrowserWindow }, t) => BrowserWindow.getAllWindows().some((w) => w.getTitle() === t),
      title,
    ),
  );
  return card;
}

/** Pasta de dados própria do teste: nunca a da pessoa nem a de desenvolvimento. */
export const newDataDir = () => mkdtemp(join(tmpdir(), 'deskglass-e2e-'));
export const removeDataDir = (dir: string) =>
  rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });

export async function waitFor<T>(
  what: string,
  probe: () => Promise<T | undefined | null | false> | T | undefined | null | false,
  timeoutMs = 15_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Tempo esgotado: ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

export async function launch(dataDir: string): Promise<RunningApp> {
  const electron = await _electron.launch({
    executablePath: electronPath as unknown as string,
    args: [ROOT, `--user-data-dir=${dataDir}`],
    cwd: ROOT,
  });
  const errors: string[] = [];
  const watch = (page: Page) => {
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`${page.url()}: ${m.text()}`);
    });
  };
  electron.windows().forEach(watch);
  electron.on('window', watch);

  await electron.evaluate(({ session }) => {
    const seen: string[] = [];
    (globalThis as { e2eRequests?: string[] }).e2eRequests = seen;
    const filter = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
    session.defaultSession.webRequest.onBeforeRequest(filter, (details, done) => {
      seen.push(details.url);
      done({ cancel: true });
    });
  });

  const settings = await waitFor('janela de configurações', () =>
    electron.windows().find((p) => p.url().endsWith('settings.html')),
  );
  await settings.waitForSelector('.side');

  return {
    electron,
    settings,
    dataDir,
    errors,
    requests: () =>
      electron.evaluate(() => (globalThis as { e2eRequests?: string[] }).e2eRequests ?? []),
    card: (id) => openCard(electron, id),
    json: async (file) => JSON.parse(await readFile(join(dataDir, file), 'utf8')),
    quit: () => electron.close(),
    kill: async () => {
      // O processo que o Playwright conhece é só o cmd que abriu o app.
      process.kill(await electron.evaluate(() => process.pid), 'SIGKILL');
      // Os processos filhos ainda seguram a trava de instância única por um instante.
      await waitFor('trava liberada', () => !existsSync(join(dataDir, 'lockfile')));
    },
  };
}

/** Responde aos diálogos nativos no lugar da pessoa e guarda o que foi perguntado. */
export async function answerDialogs(
  app: RunningApp,
  answers: { confirm?: boolean; file?: string },
): Promise<void> {
  await app.electron.evaluate(({ dialog }, { confirm, file }) => {
    const asked: string[] = [];
    (globalThis as { e2eAsked?: string[] }).e2eAsked = asked;
    Object.assign(dialog, {
      showMessageBox: async (...args: unknown[]) => {
        const options = args.at(-1) as { message: string; detail: string };
        asked.push(`${options.message} ${options.detail}`);
        return { response: confirm ? 0 : 1, checkboxChecked: false };
      },
      showSaveDialog: async () => ({ canceled: !file, filePath: file ?? '' }),
      showOpenDialog: async () => ({ canceled: !file, filePaths: file ? [file] : [] }),
    });
  }, answers);
}

export const askedDialogs = (app: RunningApp) =>
  app.electron.evaluate(() => (globalThis as { e2eAsked?: string[] }).e2eAsked ?? []);
