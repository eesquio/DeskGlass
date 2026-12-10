import type { BrowserWindow } from 'electron';
import { effectiveRadius, resolveAppearance } from '@shared/appearance';
import { setCardPlacement } from '@shared/cards';
import { placementFromRect, resolvePlacement, topologyKey } from '@shared/placement';
import type { Rect, Size, SizeLimits } from '@shared/types';
import { getManifest } from '@widgets/manifests';
import { applyBlur } from '../desktop/blur';
import { attachToDesktop, pushToBottom } from '../desktop/desktopIntegration';
import type { DisplayService } from '../displays/displayService';
import type { AppState } from '../state/appState';

const FALLBACK_LIMITS: SizeLimits = {
  min: { width: 120, height: 60 },
  max: { width: 2000, height: 1400 },
  default: { width: 300, height: 200 },
};

interface Slot {
  win?: BrowserWindow;
  /** O host avisou que o conteúdo do card já foi desenhado. */
  ready: boolean;
  shown: boolean;
  /** Ponteiro sobre um controle interativo (fora do modo de edição). */
  interactive: boolean;
  resizeStart?: Rect;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Cuida das janelas nativas dos cards: posição por monitor, integração com a área de
 * trabalho, modo de edição (cliques), visibilidade, arrastar e redimensionar.
 * As janelas são criadas pelo host (window.open); aqui elas são "adotadas".
 */
export class CardManager {
  private readonly slots = new Map<string, Slot>();

  constructor(
    private readonly state: AppState,
    private readonly displays: DisplayService,
  ) {}

  /** Chamado em did-create-window. */
  adopt(id: string, win: BrowserWindow): void {
    const slot = this.slot(id);
    slot.win = win;
    win.on('closed', () => this.slots.delete(id));
    // No Windows, 'moved' só dispara no fim de um arraste do usuário (WM_EXITSIZEMOVE).
    win.on('moved', () => this.savePlacement(id));
    this.tryShow(id);
  }

  /** Chamado quando o host avisa `card:ready` (pode chegar antes ou depois de adopt). */
  markReady(id: string): void {
    this.slot(id).ready = true;
    this.tryShow(id);
  }

  setInteractive(id: string, on: boolean): void {
    const slot = this.slots.get(id);
    if (!slot || slot.interactive === on) return;
    slot.interactive = on;
    this.applyMouse(id);
  }

  resize(id: string, phase: 'start' | 'move' | 'end', dx: number, dy: number): void {
    const slot = this.slots.get(id);
    const card = this.state.card(id);
    const win = slot?.win;
    if (!slot || !card || !win || win.isDestroyed() || card.locked || !this.state.editMode) return;
    if (phase === 'start') {
      slot.resizeStart = win.getBounds();
      return;
    }
    const start = slot.resizeStart;
    if (!start) return;
    const limits = this.limitsOf(card.widgetType);
    win.setBounds({
      x: start.x,
      y: start.y,
      width: Math.round(clamp(start.width + dx, limits.min.width, limits.max.width)),
      height: Math.round(clamp(start.height + dy, limits.min.height, limits.max.height)),
    });
    if (phase === 'end') {
      slot.resizeStart = undefined;
      this.savePlacement(id);
    }
  }

  /** Aplica um tamanho (ex.: sugerido pelo modelo escolhido), mantendo o canto superior esquerdo. */
  resizeTo(id: string, size: Size): void {
    const card = this.state.card(id);
    const win = this.slots.get(id)?.win;
    if (!card || card.locked || !win || win.isDestroyed()) return;
    const limits = this.limitsOf(card.widgetType);
    const { x, y } = win.getBounds();
    win.setBounds({
      x,
      y,
      width: Math.round(clamp(size.width, limits.min.width, limits.max.width)),
      height: Math.round(clamp(size.height, limits.min.height, limits.max.height)),
    });
    this.savePlacement(id);
  }

  /** Reaplica modo de edição e visibilidade depois de qualquer mudança de estado. */
  sync(): void {
    for (const [id, slot] of this.slots) {
      if (!slot.shown || !slot.win || slot.win.isDestroyed()) continue;
      this.applyMouse(id);
      this.applyAppearance(id);
      this.applyVisibility(slot.win);
    }
  }

  /** Recalcula a posição de todos os cards (monitores mudaram, retomou da suspensão...). */
  relayoutAll(): void {
    for (const [id, slot] of this.slots) if (slot.shown) this.layout(id);
  }

  /** Reaplica a integração com a área de trabalho (Explorer reiniciou, desbloqueio...). */
  reattachAll(): void {
    for (const slot of this.slots.values()) {
      if (!slot.shown || !slot.win || slot.win.isDestroyed()) continue;
      attachToDesktop(slot.win);
      if (slot.win.isVisible()) pushToBottom(slot.win);
    }
  }

  private slot(id: string): Slot {
    let slot = this.slots.get(id);
    if (!slot) {
      slot = { ready: false, shown: false, interactive: false };
      this.slots.set(id, slot);
    }
    return slot;
  }

  private limitsOf(widgetType: string): SizeLimits {
    return getManifest(widgetType)?.size ?? FALLBACK_LIMITS;
  }

  private tryShow(id: string): void {
    const slot = this.slots.get(id);
    const win = slot?.win;
    if (!slot || !win || win.isDestroyed() || !slot.ready || slot.shown) return;
    if (!this.state.card(id)) return;
    slot.shown = true;
    this.layout(id);
    attachToDesktop(win);
    this.applyAppearance(id);
    this.applyMouse(id);
    this.applyVisibility(win);
  }

  private layout(id: string): void {
    const card = this.state.card(id);
    const win = this.slots.get(id)?.win;
    if (!card || !win || win.isDestroyed()) return;
    const { rect } = resolvePlacement(
      card,
      this.displays.current(),
      this.limitsOf(card.widgetType),
    );
    win.setBounds(rect);
    // Entre monitores com escalas diferentes o Windows reajusta o tamanho ao trocar de tela;
    // a segunda chamada (já no monitor de destino) acerta o tamanho final.
    const after = win.getBounds();
    if (after.width !== rect.width || after.height !== rect.height) win.setBounds(rect);
  }

  /** Desfoque nativo conforme o tema/ajustes do card (o resto da aparência é CSS). */
  private applyAppearance(id: string): void {
    const card = this.state.card(id);
    const slot = this.slots.get(id);
    if (!card || !slot?.shown || !slot.win || slot.win.isDestroyed()) return;
    const style = resolveAppearance(card.appearance, this.state.themes);
    applyBlur(slot.win, style.blur, effectiveRadius(style));
  }

  private savePlacement(id: string): void {
    const win = this.slots.get(id)?.win;
    if (!win || win.isDestroyed() || !this.state.card(id)) return;
    const displays = this.displays.current();
    const placement = placementFromRect(win.getBounds(), displays, Date.now());
    this.state.updateCard(id, (c) => setCardPlacement(c, topologyKey(displays), placement));
    // Solto parcialmente fora da tela: traz de volta para a área visível.
    this.layout(id);
  }

  private applyMouse(id: string): void {
    const slot = this.slots.get(id);
    const win = slot?.win;
    if (!slot || !win || win.isDestroyed()) return;
    if (this.state.editMode) win.setIgnoreMouseEvents(false);
    else win.setIgnoreMouseEvents(!slot.interactive, { forward: true });
  }

  private applyVisibility(win: BrowserWindow): void {
    const visible = this.state.settings.cardsVisible;
    if (visible && !win.isVisible()) {
      win.showInactive();
      pushToBottom(win);
    } else if (!visible && win.isVisible()) {
      win.hide();
    }
  }
}
