import type { Size } from '@shared/types';

/** Tamanho dos ícones conforme o tamanho do card: o maior em que tudo cabe. */
export interface IconFit {
  /** Lado do ícone em px. */
  icon: number;
  columns: number;
  /** Nem no tamanho mínimo tudo cabe: o card rola. */
  scroll: boolean;
}

/** Espaço livre em cada lado: respiro de 6 px mais a borda do card. */
const PAD = 8;
const BAR = { min: 16, max: 128 };
const GRID = { min: 32, max: 96 };

/**
 * Célula da barra, em múltiplos do ícone. A sobra é o espaço em que o ícone cresce quando o
 * ponteiro passa (ver .sc--barra em shortcuts.css).
 */
const BAR_CELL = { width: 1.25, height: 1.5 };

/** Testa cada quantidade de colunas e fica com a que dá o maior ícone (empate: mais colunas). */
function best(count: number, limits: typeof BAR, iconFor: (columns: number) => number): IconFit {
  let fit: IconFit = { icon: 0, columns: 1, scroll: false };
  for (let columns = 1; columns <= Math.max(1, count); columns++) {
    const icon = Math.min(limits.max, Math.floor(iconFor(columns)));
    if (icon >= fit.icon) fit = { icon, columns, scroll: false };
  }
  return fit;
}

export function fitBar(size: Size, count: number): IconFit {
  const width = size.width - 2 * PAD;
  const height = size.height - 2 * PAD;
  const fit = best(count, BAR, (columns) => {
    const rows = Math.ceil(Math.max(1, count) / columns);
    return Math.min(width / columns / BAR_CELL.width, height / rows / BAR_CELL.height);
  });
  if (fit.icon >= BAR.min) return fit;
  // Não cabe nem no mínimo: preenche a largura e rola.
  return {
    icon: BAR.min,
    scroll: true,
    columns: Math.max(1, Math.floor(width / (BAR.min * BAR_CELL.width))),
  };
}

/** Largura e altura que o nome ocupa na grade (duas linhas). */
const LABEL = { width: 64, height: 34 };

export function fitGrid(size: Size, count: number, labels: boolean): IconFit {
  const width = size.width - 2 * PAD;
  const height = size.height - 2 * PAD;
  const labelHeight = labels ? LABEL.height : 0;
  const minWidth = labels ? LABEL.width : 0;
  const fit = best(count, GRID, (columns) => {
    const cell = width / columns;
    if (cell < minWidth) return 0;
    const rows = Math.ceil(Math.max(1, count) / columns);
    return Math.min(cell / 1.35, (height / rows - labelHeight) / 1.35);
  });
  if (fit.icon >= GRID.min) return fit;
  const cell = Math.max(minWidth, GRID.min * 1.35);
  return { icon: GRID.min, scroll: true, columns: Math.max(1, Math.floor(width / cell)) };
}
