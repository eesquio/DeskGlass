import { describe, expect, it } from 'vitest';
import {
  assignMonitorKeys,
  clampRect,
  initialRect,
  placementFromRect,
  resolvePlacement,
  topologyKey,
} from './placement';
import type { Placement, RawDisplay, SizeLimits } from './types';

const limits: SizeLimits = {
  min: { width: 120, height: 80 },
  max: { width: 4000, height: 4000 },
  default: { width: 300, height: 200 },
};

function raw(
  id: number,
  label: string,
  x: number,
  w: number,
  h: number,
  primary = false,
): RawDisplay {
  return {
    id,
    label,
    primary,
    scaleFactor: 1,
    bounds: { x, y: 0, width: w, height: h + 40 },
    workArea: { x, y: 0, width: w, height: h },
  };
}

const dell = (w = 2560, h = 1400) => raw(1, 'DELL U3223QE', 0, w, h, true);
const lg = () => raw(2, 'LG 27GL850', 2560, 1920, 1040);

describe('assignMonitorKeys', () => {
  it('usa o nome do monitor como chave', () => {
    expect(assignMonitorKeys([dell(), lg()]).map((d) => d.key)).toEqual([
      'DELL U3223QE',
      'LG 27GL850',
    ]);
  });

  it('numera monitores com o mesmo nome pela posição horizontal', () => {
    const right = raw(7, 'DELL', 2560, 1920, 1040);
    const left = raw(9, 'DELL', 0, 2560, 1400, true);
    const keys = assignMonitorKeys([right, left]);
    expect(keys.find((d) => d.id === 9)?.key).toBe('DELL#1');
    expect(keys.find((d) => d.id === 7)?.key).toBe('DELL#2');
  });

  it('usa o id quando o monitor não tem nome', () => {
    expect(assignMonitorKeys([raw(42, '  ', 0, 100, 100, true)])[0]?.key).toBe('monitor-42');
  });
});

describe('topologyKey', () => {
  it('independe da ordem dos monitores', () => {
    const a = assignMonitorKeys([dell(), lg()]);
    const b = assignMonitorKeys([lg(), dell()]);
    expect(topologyKey(a)).toBe(topologyKey(b));
  });
});

describe('placementFromRect', () => {
  it('ancora nas bordas mais próximas do monitor com maior interseção', () => {
    const displays = assignMonitorKeys([dell(), lg()]);
    const p = placementFromRect(
      { x: 2560 + 1920 - 320, y: 1040 - 230, width: 300, height: 200 },
      displays,
      5,
    );
    expect(p).toEqual<Placement>({
      monitorKey: 'LG 27GL850',
      anchorX: 'right',
      anchorY: 'bottom',
      offsetX: 20,
      offsetY: 30,
      width: 300,
      height: 200,
      areaWidth: 1920,
      areaHeight: 1040,
      updatedAt: 5,
    });
  });

  it('ancora à esquerda e em cima quando mais perto dessas bordas', () => {
    const displays = assignMonitorKeys([dell()]);
    const p = placementFromRect({ x: 40, y: 60, width: 300, height: 200 }, displays, 1);
    expect([p.anchorX, p.anchorY, p.offsetX, p.offsetY]).toEqual(['left', 'top', 40, 60]);
  });
});

describe('resolvePlacement', () => {
  it('mantém o card no canto inferior direito quando a resolução diminui', () => {
    const before = assignMonitorKeys([dell(2560, 1400)]);
    const p = placementFromRect({ x: 2240, y: 1180, width: 300, height: 200 }, before, 1);
    const after = assignMonitorKeys([dell(1920, 1040)]);
    const result = resolvePlacement({ placements: { [topologyKey(after)]: p } }, after, limits);
    expect(result).toEqual({
      rect: { x: 1600, y: 820, width: 300, height: 200 },
      monitorKey: 'DELL U3223QE',
      source: 'exact',
    });
  });

  it('usa o placement de outra topologia quando o monitor dele está conectado', () => {
    const both = assignMonitorKeys([dell(), lg()]);
    const p = placementFromRect({ x: 100, y: 100, width: 300, height: 200 }, both, 1);
    const onlyDell = assignMonitorKeys([dell()]);
    const result = resolvePlacement({ placements: { [topologyKey(both)]: p } }, onlyDell, limits);
    expect(result.source).toBe('monitor');
    expect(result.rect).toEqual({ x: 100, y: 100, width: 300, height: 200 });
  });

  it('prefere o placement mais recente entre os que têm monitor conectado', () => {
    const displays = assignMonitorKeys([dell()]);
    const old = placementFromRect({ x: 10, y: 10, width: 300, height: 200 }, displays, 1);
    const recent = placementFromRect({ x: 500, y: 500, width: 300, height: 200 }, displays, 2);
    const result = resolvePlacement({ placements: { a: old, b: recent } }, displays, limits);
    expect(result.rect.x).toBe(500);
  });

  it('monitor desconectado: leva o card para o principal, proporcional e visível', () => {
    const both = assignMonitorKeys([dell(), lg()]);
    const p = placementFromRect(
      { x: 2560 + 1920 - 320, y: 1040 - 230, width: 300, height: 200 },
      both,
      1,
    );
    const onlyDell = assignMonitorKeys([dell()]);
    const result = resolvePlacement({ placements: { [topologyKey(both)]: p } }, onlyDell, limits);
    expect(result.source).toBe('fallback');
    expect(result.monitorKey).toBe('DELL U3223QE');
    // Ancorado à direita/embaixo com deslocamento escalado (20 × 2560/1920, 30 × 1400/1040).
    expect(result.rect).toEqual({
      x: 2560 - 27 - 300,
      y: 1400 - 40 - 200,
      width: 300,
      height: 200,
    });
  });

  it('sem placement salvo: centraliza no principal com o tamanho padrão', () => {
    const displays = assignMonitorKeys([lg(), dell()]);
    expect(resolvePlacement({ placements: {} }, displays, limits)).toEqual({
      rect: { x: 1130, y: 600, width: 300, height: 200 },
      monitorKey: 'DELL U3223QE',
      source: 'fallback',
    });
  });

  it('não altera os placements salvos', () => {
    const both = assignMonitorKeys([dell(), lg()]);
    const p = placementFromRect({ x: 3000, y: 100, width: 300, height: 200 }, both, 1);
    const saved = { placements: { [topologyKey(both)]: { ...p } } };
    resolvePlacement(saved, assignMonitorKeys([dell()]), limits);
    expect(saved.placements[topologyKey(both)]).toEqual(p);
  });
});

describe('clampRect', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 };

  it('limita um card maior que a área visível', () => {
    expect(clampRect({ x: -50, y: 900, width: 3000, height: 2000 }, area, limits)).toEqual(area);
  });

  it('respeita o tamanho mínimo e máximo do widget', () => {
    const r = clampRect({ x: 0, y: 0, width: 50, height: 5000 }, area, {
      ...limits,
      max: { width: 600, height: 600 },
    });
    expect([r.width, r.height]).toEqual([120, 600]);
  });

  it('usa a área inteira quando ela é menor que o mínimo do widget', () => {
    const tiny = { x: 10, y: 10, width: 100, height: 60 };
    expect(clampRect({ x: 0, y: 0, width: 300, height: 200 }, tiny, limits)).toEqual(tiny);
  });

  it('arredonda para pixels inteiros', () => {
    expect(clampRect({ x: 10.6, y: 20.4, width: 300.5, height: 200.2 }, area, limits)).toEqual({
      x: 11,
      y: 20,
      width: 301,
      height: 200,
    });
  });
});

describe('initialRect', () => {
  const display = assignMonitorKeys([dell()])[0]!;

  it('centraliza o primeiro card na área de trabalho', () => {
    expect(initialRect(display, { width: 300, height: 200 }, 0)).toEqual({
      x: 1130,
      y: 600,
      width: 300,
      height: 200,
    });
  });

  it('desloca cards seguintes em cascata para não empilhar exatamente', () => {
    expect(initialRect(display, { width: 300, height: 200 }, 2)).toMatchObject({ x: 1178, y: 648 });
  });

  it('a cascata recomeça a cada 8 cards', () => {
    expect(initialRect(display, { width: 300, height: 200 }, 8)).toMatchObject({ x: 1130, y: 600 });
  });
});
