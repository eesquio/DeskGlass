import { EventEmitter } from 'node:events';
import { screen, type Display } from 'electron';
import { assignMonitorKeys } from '@shared/placement';
import type { DisplayInfo, RawDisplay } from '@shared/types';

function toRaw(display: Display, primaryId: number): RawDisplay {
  return {
    id: display.id,
    label: display.label,
    primary: display.id === primaryId,
    bounds: display.bounds,
    workArea: display.workArea,
    scaleFactor: display.scaleFactor,
  };
}

/** Monitores conectados com chave estável; avisa (com debounce) quando algo muda. */
export class DisplayService extends EventEmitter<{ changed: [] }> {
  private timer: ReturnType<typeof setTimeout> | undefined;

  current(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id;
    return assignMonitorKeys(screen.getAllDisplays().map((d) => toRaw(d, primaryId)));
  }

  start(): void {
    const changed = () => {
      // O Windows dispara vários eventos seguidos ao conectar/desconectar um monitor.
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.emit('changed'), 500);
    };
    screen.on('display-added', changed);
    screen.on('display-removed', changed);
    screen.on('display-metrics-changed', changed);
  }
}
