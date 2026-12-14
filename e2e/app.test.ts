import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import koffi from 'koffi';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ConfigDocument } from '@shared/config';
import { manifests } from '@widgets/manifests';
import {
  answerDialogs,
  askedDialogs,
  launch,
  newDataDir,
  removeDataDir,
  waitFor,
  type RunningApp,
} from './launch';

let dataDir: string;
let app: RunningApp;

beforeEach(async () => {
  dataDir = await newDataDir();
  app = await launch(dataDir);
});

afterEach(async () => {
  await app.quit().catch(() => {});
  await removeDataDir(dataDir);
});

const snapshot = () => app.settings.evaluate(() => window.deskglass.invoke('state:get'));
const addCard = (type: string) =>
  app.settings.evaluate((t) => window.deskglass.invoke('cards:add', t), type);
const removeCard = (id: string) =>
  app.settings.evaluate((i) => window.deskglass.invoke('cards:remove', i), id);

type NotesDoc = { cards: Record<string, { notes: { text: string }[] }> };
const savedNote = async (id: string) =>
  (await app.json<NotesDoc>('data/notes.json').catch(() => null))?.cards[id]?.notes[0]?.text;
const shownNote = async (id: string) => {
  const card = await app.card(id);
  await card.waitFor('textarea');
  return card.run<string>("document.querySelector('textarea').value");
};

async function writeNote(id: string, text: string): Promise<void> {
  await (await app.card(id)).type('textarea', text);
  await waitFor(`nota gravada: ${text}`, async () => (await savedNote(id)) === text);
}

describe('abertura', () => {
  it('primeira vez: mostra as configurações, o relógio e a data, sem erros', async () => {
    const { cards } = await snapshot();
    expect(cards.map((c) => c.widgetType)).toEqual(['clock', 'date']);
    const clock = await app.card(cards[0]!.id);
    await clock.waitFor('.dg-card__content');
    expect(await clock.text()).toMatch(/\d{1,2}/);
    expect(app.errors).toEqual([]);
  });

  it('config.json corrompido: abre com o backup e preserva o arquivo ruim', async () => {
    const id = await addCard('notes');
    await app.quit();
    // O backup é feito ao abrir, do arquivo que estava bom.
    app = await launch(dataDir);
    await app.quit();
    await writeFile(join(dataDir, 'config.json'), '{"schemaVersion": 2, "car');
    app = await launch(dataDir);
    expect((await snapshot()).cards.map((c) => c.id)).toContain(id);
    expect((await readdir(dataDir)).some((f) => f.startsWith('config.corrompido-'))).toBe(true);
  });
});

describe('cards', () => {
  it('todos os widgets, em todos os modelos, desenham sem erro', async () => {
    for (const { id: type, layouts } of manifests) {
      const id = await addCard(type);
      const page = await app.card(id);
      for (const layout of layouts) {
        await app.settings.evaluate(
          ([i, l]) => window.deskglass.invoke('cards:update', i, { layout: l }),
          [id, layout.id] as const,
        );
        await page.waitFor('.dg-card__content > *');
        const text = await page.text();
        expect(text, `${type}/${layout.id}`).not.toMatch(/undefined|NaN|\[object/);
      }
      // O painel de opções do widget também.
      await app.settings.evaluate((i) => window.deskglass.invoke('ui:open-settings', i), id);
      await app.settings.waitForSelector('.models');
      await answerDialogs(app, { confirm: true });
      await removeCard(id);
    }
    expect(app.errors).toEqual([]);
  }, 180_000);

  it('ficam fora do Alt+Tab e nunca pegam o foco ao aparecer', async () => {
    const id = await addCard('weather');
    await (await app.card(id)).waitFor('.dg-card__content');
    const windows = await waitFor('cards visíveis', async () => {
      const list = await app.electron.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .filter((w) => w.getTitle().startsWith('DeskGlass card'))
          .map((w) => ({
            hwnd: Number(w.getNativeWindowHandle().readBigUInt64LE()),
            visible: w.isVisible(),
            focused: w.isFocused(),
          })),
      );
      return list.length === 3 && list.every((w) => w.visible) && list;
    });
    const getStyle = koffi
      .load('user32.dll')
      .func('intptr_t GetWindowLongPtrW(intptr_t hwnd, int index)');
    for (const { hwnd, focused } of windows) {
      expect(focused).toBe(false);
      expect(Number(getStyle(hwnd, -20)) & 0x80).toBe(0x80); // WS_EX_TOOLWINDOW
    }
  });

  it('o card volta a ser desenhado se o Chromium trocar o documento da janela', async () => {
    const id = await addCard('notes');
    await writeNote(id, 'ainda aqui');
    const card = await app.card(id);
    await card.run('document.documentElement.dataset.old = "1"');
    await card.run('void location.reload()');
    await waitFor('documento novo', () => card.run('!document.documentElement.dataset.old'));
    expect(await shownNote(id)).toBe('ainda aqui');
    expect(await card.run('document.title')).toBe(`DeskGlass card ${id}`);
  });

  it('remover pede confirmação, dizendo o que será apagado', async () => {
    const id = await addCard('notes');
    await writeNote(id, 'importante');
    await answerDialogs(app, { confirm: false });
    expect(await removeCard(id)).toBe(false);
    expect((await askedDialogs(app))[0]).toMatch(/nota/);
    expect(await savedNote(id)).toBe('importante');
    await answerDialogs(app, { confirm: true });
    expect(await removeCard(id)).toBe(true);
    await waitFor('nota apagada', async () => (await savedNote(id)) === undefined);
  });
});

describe('dados', () => {
  it('a nota continua lá depois de o processo ser derrubado', async () => {
    const id = await addCard('notes');
    await writeNote(id, 'não me perca — ação, você');
    await app.kill();
    app = await launch(dataDir);
    expect(await shownNote(id)).toBe('não me perca — ação, você');
  });

  it('sair grava o que ainda não tinha ido para o disco', async () => {
    const id = await addCard('tasks');
    await app.quit();
    app = await launch(dataDir);
    expect((await snapshot()).cards.some((c) => c.id === id)).toBe(true);
  });

  it('backup: exporta, muda tudo, importa e volta ao que era', async () => {
    const file = join(dataDir, 'meu.deskglass');
    const note = await addCard('notes');
    await writeNote(note, 'antes');
    await app.settings.evaluate(() => window.deskglass.invoke('ui:open-settings'));
    await app.settings.getByRole('button', { name: 'Geral' }).click();
    await answerDialogs(app, { confirm: true, file });
    await app.settings.getByRole('button', { name: 'Exportar…' }).click();
    await app.settings.getByText('Backup salvo em').waitFor();

    // Como se o backup viesse de um PC com outro monitor, bem longe da tela daqui.
    const backup = JSON.parse(await readFile(file, 'utf8')) as {
      config: ConfigDocument;
      data: Record<string, unknown>;
    };
    expect(Object.keys(backup.data)).not.toContain('clipboard');
    for (const card of backup.config.cards) {
      for (const p of Object.values(card.placements)) {
        Object.assign(p, { monitorKey: 'outro', offsetX: 9000, offsetY: 9000 });
      }
    }
    await writeFile(file, JSON.stringify(backup));

    await writeNote(note, 'depois');
    const extra = await addCard('countdown');
    await app.settings.getByRole('button', { name: 'Geral' }).click();
    await app.settings.getByRole('button', { name: 'Importar…' }).click();
    await app.settings.getByText('Backup importado').waitFor();

    expect((await snapshot()).cards.map((c) => c.id)).not.toContain(extra);
    expect(await savedNote(note)).toBe('antes');
    await waitFor('nota na tela', async () => (await shownNote(note)) === 'antes');

    const safety = (await readdir(join(dataDir, 'backups'))).find((f) =>
      f.startsWith('antes-da-restauracao-'),
    );
    expect(await readFile(join(dataDir, 'backups', safety!), 'utf8')).toContain('depois');

    const offscreen = await app.electron.evaluate(({ BrowserWindow, screen }) =>
      BrowserWindow.getAllWindows()
        .filter((w) => w.getTitle().startsWith('DeskGlass card'))
        .map((w) => w.getBounds())
        .filter(
          (b) =>
            !screen.getAllDisplays().some(({ bounds: d }) => {
              const inX = b.x >= d.x && b.x + b.width <= d.x + d.width;
              return inX && b.y >= d.y && b.y + b.height <= d.y + d.height;
            }),
        ),
    );
    expect(offscreen).toEqual([]);
  });

  it('atalho: funciona sem o original e vai junto no backup', async () => {
    const id = await addCard('shortcuts');
    const original = join(dataDir, 'Bloco de Notas.lnk');
    await app.electron.evaluate(({ shell }, path) => {
      shell.writeShortcutLink(path, { target: 'C:\\Windows\\System32\\notepad.exe' });
      // Só registra o que seria aberto.
      const opened: string[] = [];
      (globalThis as { e2eOpened?: string[] }).e2eOpened = opened;
      Object.assign(shell, {
        openPath: async (file: string) => {
          opened.push(file);
          return '';
        },
      });
    }, original);
    const add = () =>
      app.settings.evaluate(
        ([i, target]) => window.deskglass.invoke('shortcuts:add', i, [{ kind: 'path', target }]),
        [id, original] as const,
      );
    expect(await add()).toEqual([]);
    expect(await add()).toEqual(['duplicate']);
    const card = await app.card(id);
    await card.waitFor('img.sc-icon');

    const file = join(dataDir, 'com-atalho.deskglass');
    await answerDialogs(app, { confirm: true, file });
    await app.settings.evaluate(() => window.deskglass.invoke('backup:export', false));
    await rm(original);
    await removeCard(id);
    await app.settings.evaluate(() => window.deskglass.invoke('backup:import'));
    await rm(join(dataDir, 'shortcut-cache'), { recursive: true });

    await (await app.card(id)).waitFor('button.sc-item:not(.is-missing)');
    await (await app.card(id)).run("document.querySelector('button.sc-item').click()");
    const opened = await waitFor('atalho aberto', async () => {
      const list = await app.electron.evaluate(
        () => (globalThis as { e2eOpened?: string[] }).e2eOpened ?? [],
      );
      return list[0];
    });
    expect(opened).toMatch(/shortcut-cache\\[0-9a-f]{32}\.lnk$/);
    expect((await readFile(opened)).length).toBeGreaterThan(0);
  });

  it('arquivo que não é backup: avisa e não muda nada', async () => {
    const file = join(dataDir, 'ruim.deskglass');
    await writeFile(file, '{"format":"deskglass-backup","formatVersion":1');
    const before = (await snapshot()).cards;
    await answerDialogs(app, { confirm: true, file });
    await app.settings.getByRole('button', { name: 'Geral' }).click();
    await app.settings.getByRole('button', { name: 'Importar…' }).click();
    await app.settings.getByText('não é um backup do DeskGlass').waitFor();
    expect((await snapshot()).cards).toEqual(before);
    expect(await askedDialogs(app)).toEqual([]);
  });
});

describe('rede', () => {
  it('só fala com o Open-Meteo, e só quando há uma cidade', async () => {
    const id = await addCard('weather');
    await (await app.card(id)).waitFor('.dg-card__content');
    expect(await app.requests()).toEqual([]);
    await app.settings.evaluate(
      (i) =>
        window.deskglass.invoke('cards:update', i, {
          config: {
            location: { name: 'Teste', detail: 'Teste', latitude: 0, longitude: 0 },
            unit: 'c',
          },
        }),
      id,
    );
    const urls = await waitFor('consulta ao clima', async () => {
      const list = await app.requests();
      return list.length > 0 && list;
    });
    expect(urls.map((u) => new URL(u).hostname.replace(/^.*?(open-meteo\.com)$/, '$1'))).toEqual(
      urls.map(() => 'open-meteo.com'),
    );
  });
});
