/** Retângulo em DIP (pixels independentes de dispositivo), coordenadas da tela virtual. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Tamanhos de um tipo de widget, em DIP. */
export interface SizeLimits {
  min: Size;
  max: Size;
  default: Size;
}

/** Monitor como o Electron informa (subconjunto de `Electron.Display`). */
export interface RawDisplay {
  id: number;
  label: string;
  primary: boolean;
  bounds: Rect;
  workArea: Rect;
  scaleFactor: number;
}

/** Monitor com chave estável (sobrevive a mudanças de resolução e reconexão). */
export interface DisplayInfo extends RawDisplay {
  key: string;
}

/** Posição salva de um card, relativa à área de trabalho de um monitor. */
export interface Placement {
  monitorKey: string;
  anchorX: 'left' | 'right';
  anchorY: 'top' | 'bottom';
  /** Distância até a borda de ancoragem, em DIP. */
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  /** Tamanho da área de trabalho do monitor quando o placement foi salvo. */
  areaWidth: number;
  areaHeight: number;
  /** Epoch ms da última gravação. */
  updatedAt: number;
}
