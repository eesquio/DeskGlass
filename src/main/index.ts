import { app, ipcMain, screen, type BrowserWindow } from 'electron';
import {
  attachToDesktop,
  describeAttachment,
  onTaskbarCreated,
  pushToBottom,
} from './desktop/desktopIntegration';
import { createHostWindow } from './windows/hostWindow';

// Spike da Tarefa 4: DESKGLASS_SPIKE=<n> abre n cards de teste.
const spikeCount = Number(process.env['DESKGLASS_SPIKE'] ?? '2');
const cards = new Map<string, BrowserWindow>();
const pending = new Map<string, BrowserWindow>();

function placeSpikeCard(id: string, win: BrowserWindow): void {
  const index = Number(id.replace('spike-', ''));
  const area = screen.getPrimaryDisplay().workArea;
  const col = index % 5;
  const row = Math.floor(index / 5);
  win.setBounds({
    x: area.x + 80 + col * 330,
    y: area.y + 80 + row * 210,
    width: 300,
    height: 180,
  });
  attachToDesktop(win);
  win.showInactive();
  pushToBottom(win);
  cards.set(id, win);
  console.log(`[spike] card ${id}`, describeAttachment(win));
}

function logMetrics(): void {
  const metrics = app.getAppMetrics();
  const totalMb = metrics.reduce((sum, m) => sum + m.memory.workingSetSize, 0) / 1024;
  const privateMb = metrics.reduce((sum, m) => sum + (m.memory.privateBytes ?? 0), 0) / 1024;
  console.log(
    `[spike] ${cards.size} cards · ${metrics.length} processos · working set ${totalMb.toFixed(0)} MB · privado ${privateMb.toFixed(0)} MB`,
  );
  for (const m of metrics) {
    console.log(`[spike]   ${m.type.padEnd(10)} ${(m.memory.workingSetSize / 1024).toFixed(0)} MB`);
  }
}

void app.whenReady().then(() => {
  // O card só é posicionado e mostrado depois que o host avisa que ele já renderizou.
  ipcMain.on('card:ready', (_event, id: string) => {
    const win = pending.get(id);
    if (!win) return;
    pending.delete(id);
    placeSpikeCard(id, win);
  });
  const host = createHostWindow((id, win) => pending.set(id, win), `?spike=${spikeCount}`);
  onTaskbarCreated(host, () => {
    console.log('[spike] TaskbarCreated: reanexando cards');
    for (const win of cards.values()) attachToDesktop(win);
  });
  setTimeout(logMetrics, 10_000);
});
app.on('window-all-closed', () => app.quit());
