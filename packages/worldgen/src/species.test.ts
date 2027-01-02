// Especies silvestres (P3.8) sobre continentes dibujados a mano: una provincia por casilla de 500 km.
import { WildSpecies } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import {
  computeSpecies,
  landmasses,
  poorContinents,
  speciesIn,
  type SpeciesInput,
} from './species';

vi.setConfig({ testTimeout: 60_000 }); // L-017

const CELL_KM = 500;
const WIDTH = 80;
const HEIGHT = 40;

interface World extends SpeciesInput {
  readonly count: number;
  readonly xy: readonly (readonly [number, number])[];
}

/** `land` dibuja la tierra; `rain` y `temperature`, su clima (parejo si no se dice). */
function world(o: {
  land: (x: number, y: number) => boolean;
  temperature?: (x: number, y: number) => number;
  rain?: (x: number, y: number) => number;
}): World {
  const cells = WIDTH * HEIGHT;
  const province = new Uint16Array(cells);
  const xy: [number, number][] = [[-1, -1]];
  for (let i = 0; i < cells; i++) {
    const [x, y] = [i % WIDTH, Math.floor(i / WIDTH)];
    if (!o.land(x, y)) continue;
    province[i] = xy.length;
    xy.push([x, y]);
  }
  const n = xy.length - 1;
  const offsets = [0, 0];
  const neighbors: number[] = [];
  for (let p = 1; p <= n; p++) {
    const [x, y] = xy[p] ?? [0, 0];
    const near = [
      [x, y - 1],
      [(x + WIDTH - 1) % WIDTH, y],
      [(x + 1) % WIDTH, y],
      [x, y + 1],
    ]
      .filter(([, b]) => (b ?? 0) >= 0 && (b ?? 0) < HEIGHT)
      .map(([a, b]) => province[(b ?? 0) * WIDTH + (a ?? 0)] ?? 0)
      .filter((q) => q > 0)
      .sort((a, b) => a - b);
    neighbors.push(...near);
    offsets.push(neighbors.length);
  }
  const each = (f: ((x: number, y: number) => number) | undefined, value: number) =>
    Float64Array.from({ length: cells }, (_, i) => f?.(i % WIDTH, Math.floor(i / WIDTH)) ?? value);
  const temperature = each(o.temperature, 15);
  const precipitation = each(o.rain, 600);
  return {
    count: n,
    xy,
    province,
    width: WIDTH,
    cellKm: CELL_KM,
    climate: {
      temperature: Float32Array.from(temperature),
      tempAmplitude: new Float32Array(cells).fill(10),
      precipitation: Float32Array.from(precipitation),
      precipSeasonality: new Float32Array(cells).fill(0),
    },
    local: { temperature, precipitation },
    graph: {
      offsets: Uint32Array.from(offsets),
      neighbors: Uint32Array.from(neighbors),
      kind: new Uint8Array(neighbors.length),
      baseCost: new Float32Array(neighbors.length).fill(1),
      borderLength: new Float32Array(neighbors.length).fill(1),
    },
    area: new Float64Array(n + 1).fill(CELL_KM * CELL_KM),
    centroidX: Float32Array.from(xy, ([x]) => x),
    centroidY: Float32Array.from(xy, ([, y]) => y),
  };
}
const SEEDS = Array.from({ length: 40 }, (_, k) => k + 1);
const provincesWith = (w: World, bits: Uint32Array, key: string) => {
  const s = WildSpecies.indexOf(key);
  return Array.from({ length: w.count }, (_, k) => k + 1).filter((p) => ((bits[p] ?? 0) >>> s) & 1);
};
/** Un continente grande al oeste, uno mediano al este y una isla. */
const twoLands = world({
  land: (x, y) =>
    (x < 36 && y >= 10 && y < 30) ||
    (x >= 45 && x < 60 && y >= 12 && y < 27) ||
    (x === 70 && y < 3),
});

describe('landmasses', () => {
  it('ordena de mayor a menor y deja afuera las islas', () => {
    const l = landmasses(twoLands.graph, twoLands.area);
    expect(l.count).toBe(2);
    const at = (x: number, y: number) => l.of[twoLands.province[y * WIDTH + x] ?? 0];
    expect([at(5, 15), at(50, 15), at(70, 1)]).toEqual([0, 1, -1]);
    expect(l.of[0]).toBe(-1);
  });
});

describe('poorContinents', () => {
  it('el mayor nunca es pobre y, si hay otros, alguno siempre lo es', () => {
    let all = 0;
    for (const seed of SEEDS) {
      const poor = poorContinents(seed, 4);
      expect(poor[0]).toBe(0);
      const n = poor.reduce((s, x) => s + x, 0);
      expect(n).toBeGreaterThanOrEqual(1);
      if (n === 3) all++;
    }
    expect(all).toBeLessThan(SEEDS.length / 2);
    expect([...poorContinents(1, 1)]).toEqual([0]);
  });
});

describe('computeSpecies', () => {
  it('mismo seed, mismo reparto; otro seed, otro', () => {
    expect(computeSpecies(1, twoLands)).toEqual(computeSpecies(1, twoLands));
    expect(computeSpecies(2, twoLands)).not.toEqual(computeSpecies(1, twoLands));
  });
  it('desde un foco nadie llega más lejos que su alcance ni cruza el mar', () => {
    const lands = landmasses(twoLands.graph, twoLands.area);
    for (const seed of SEEDS) {
      const bits = computeSpecies(seed, twoLands);
      const range = WildSpecies.byKey('sheep').rangeKm;
      const home = provincesWith(twoLands, bits, 'sheep');
      expect(home.length).toBeGreaterThan(5);
      expect(new Set(home.map((p) => lands.of[p])).size).toBe(1);
      for (const [f, k] of [
        [0, 0],
        [1, 1],
      ] as const) {
        const v = home.map((p) => twoLands.xy[p]?.[f] ?? 0);
        expect((Math.max(...v) - Math.min(...v)) * CELL_KM, `eje ${k}`).toBeLessThanOrEqual(
          2 * range,
        );
      }
    }
  });
  it('el mundo es un cilindro: una especie cruza el borde del mapa', () => {
    // La tierra ocupa el borde este-oeste: sin la vuelta, cruzarlo costaría 40.000 km.
    const w = world({ land: (x, y) => (x < 20 || x >= 60) && y >= 15 && y < 25 });
    const both = SEEDS.filter((seed) => {
      const xs = provincesWith(w, computeSpecies(seed, w), 'cattle').map((p) => w.xy[p]?.[0] ?? 0);
      return xs.some((x) => x < 20) && xs.some((x) => x >= 60);
    });
    expect(both.length).toBeGreaterThan(SEEDS.length / 2);
  });
  it('un clima ajeno ancho la frena; uno angosto, no', () => {
    const crossed = (desertCells: number) => {
      const w = world({
        land: (x, y) => x < 60 && y >= 15 && y < 25,
        rain: (x) => (x >= 30 && x < 30 + desertCells ? 5 : 600),
      });
      return SEEDS.filter((seed) => {
        const home = provincesWith(w, computeSpecies(seed, w), 'cattle');
        const xs = home.map((p) => w.xy[p]?.[0] ?? 0);
        return Math.min(...xs) < 30 && Math.max(...xs) >= 30 + desertCells;
      }).length;
    };
    expect(crossed(1)).toBeGreaterThan(SEEDS.length / 2);
    expect(crossed(5)).toBe(0);
  });
  it('un continente ancho comparte más que uno alto de la misma superficie', () => {
    // La oveja vive entre las filas 26 y 34 (y sus simétricas del norte).
    const temperature = (_: number, y: number) => 28 - 1.8 * Math.abs(y - HEIGHT / 2);
    const wide = world({ land: (x, y) => x < 32 && y >= 26 && y < 34, temperature });
    const tall = world({ land: (x, y) => x < 8 && y >= 4 && y < 36, temperature });
    expect(wide.count).toBe(tall.count);
    const spread = (w: World) =>
      SEEDS.reduce((s, seed) => s + provincesWith(w, computeSpecies(seed, w), 'sheep').length, 0);
    expect(spread(wide)).toBeGreaterThan(1.3 * spread(tall));
  });
  it('los grandes mamíferos faltan en los continentes pobres, pero no las plantas', () => {
    const lands = landmasses(twoLands.graph, twoLands.area);
    let mammals = 0;
    let plants = 0;
    for (const seed of SEEDS) {
      const bits = computeSpecies(seed, twoLands);
      let there = 0;
      for (let p = 1; p <= twoLands.count; p++) if (lands.of[p] === 1) there |= bits[p] ?? 0;
      for (const s of speciesIn(there >>> 0)) {
        if (WildSpecies.at(s).kind === 'largeMammal') mammals++;
        else plants++;
      }
    }
    // Con dos continentes, el segundo siempre es el pobre.
    expect(mammals / SEEDS.length).toBeLessThan(1);
    expect(plants / SEEDS.length).toBeGreaterThan(1);
  });
  it('mira el invierno: la papa no vive donde hiela aunque el verano le sirva', () => {
    const cold = world({ land: (x) => x < 40, temperature: () => 6 });
    for (const seed of SEEDS.slice(0, 5))
      expect(provincesWith(cold, computeSpecies(seed, cold), 'potato')).toEqual([]);
  });
  it('sin clima apto no hay especies, y no falla', () => {
    const ice = world({ land: (x) => x < 40, temperature: () => -40 });
    expect(computeSpecies(1, ice).every((b) => b === 0)).toBe(true);
  });
  it('un rincón de su clima no alcanza; un quinto de la provincia, sí', () => {
    // Dos provincias de diez celdas pegadas: una con una celda apta, la otra con tres.
    const wet = new Set([0, 10, 11, 12]);
    const two = world({ land: (x, y) => y === 0 && x < 20, rain: (x) => (wet.has(x) ? 600 : 5) });
    const input: SpeciesInput = {
      ...two,
      province: two.province.map((_, i) => (i < 10 ? 1 : i < 20 ? 2 : 0)),
      graph: {
        offsets: Uint32Array.from([0, 0, 1, 2]),
        neighbors: Uint32Array.from([2, 1]),
        kind: new Uint8Array(2),
        baseCost: new Float32Array(2).fill(1),
        borderLength: new Float32Array(2).fill(1),
      },
      area: Float64Array.from([0, 4e6, 4e6]),
      centroidX: Float32Array.from([0, 0, 1]),
      centroidY: new Float32Array(3),
    };
    for (const seed of SEEDS) {
      const bits = computeSpecies(seed, input);
      expect(((bits[2] ?? 0) >>> WildSpecies.indexOf('sheep')) & 1).toBe(1);
      expect(((bits[1] ?? 0) >>> WildSpecies.indexOf('sheep')) & 1).toBe(0);
    }
  });
});

describe('speciesIn', () => {
  it('lista los índices de los bits, incluido el más alto', () => {
    expect(speciesIn(0)).toEqual([]);
    expect(speciesIn(0b101)).toEqual([0, 2]);
    const last = WildSpecies.rows.length - 1;
    expect(speciesIn((1 << last) >>> 0)).toEqual([last]);
  });
});
