import { Resources, Soils, WildSpecies } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import {
  D8_DX,
  D8_DY,
  generateWorld,
  isLake,
  NO_DIR,
  speciesIn,
  validateParams,
  type TectonicFields,
  Water,
  WORLDGEN_STAGES,
  type WorldParams,
  type WorldStatic,
} from './index';

// Generar un mundo chico tarda ~1 s; algunos tests generan varios.
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const cache = new Map<string, WorldStatic>();
function world(params: Partial<WorldParams> = {}): WorldStatic {
  const p: WorldParams = {
    seed: 1,
    size: 'small',
    mapType: 'continents',
    landFraction: 0.3,
    ...params,
  };
  const key = JSON.stringify(p);
  let w = cache.get(key);
  if (!w) {
    w = generateWorld(p);
    cache.set(key, w);
  }
  return w;
}

function downstream(w: WorldStatic, i: number): number {
  const { width } = w.raster;
  const k = w.raster.flowDir[i] ?? NO_DIR;
  const x = i % width;
  const y = (i - x) / width;
  return (y + (D8_DY[k] ?? 0)) * width + ((x + (D8_DX[k] ?? 0) + width) % width);
}

describe('worldgen v2 · determinismo', () => {
  it('misma seed → mismo hash; otra seed o tipo → otro', () => {
    const a = world();
    expect(generateWorld(a.params).hash).toBe(a.hash);
    expect(world({ seed: 2 }).hash).not.toBe(a.hash);
    expect(world({ mapType: 'pangaea' }).hash).not.toBe(a.hash);
  });

  it('golden del mundo chico (si cambia a propósito, subir ENGINE_VERSION y actualizar)', () => {
    expect(world().hash).toBe('06eb687137550dd2');
  });

  it('avisa cada etapa en orden', () => {
    const stages: string[] = [];
    generateWorld({ seed: 3, size: 'small', mapType: 'archipelago', landFraction: 0.2 }, (s) =>
      stages.push(s),
    );
    expect(stages).toEqual([...WORLDGEN_STAGES]);
  });
});

describe('worldgen v2 · relieve y agua', () => {
  it.each([
    ['continents', 0.3],
    ['pangaea', 0.4],
    ['archipelago', 0.15],
  ] as const)(
    '%s: fracción de tierra dentro de ±5%% del parámetro (%s)',
    (mapType, landFraction) => {
      const w = world({ mapType, landFraction, seed: 5 });
      let land = 0;
      for (const v of w.raster.water) if (v !== Water.ocean) land++;
      const f = land / w.raster.water.length;
      expect(Math.abs(f - landFraction) / landFraction).toBeLessThanOrEqual(0.05);
    },
  );

  it('el wrap E-O no tiene costura (control: la mitad opuesta del mundo sí difiere)', () => {
    const w = world();
    const { width, height, elevation } = w.raster;
    const diff = (x1: number, x2: number) => {
      let sum = 0;
      for (let y = 0; y < height; y++) {
        sum += Math.abs((elevation[y * width + x1] ?? 0) - (elevation[y * width + x2] ?? 0));
      }
      return sum / height;
    };
    let interior = 0;
    for (let x = 0; x < width - 1; x += 16) interior += diff(x, x + 1);
    interior /= Math.ceil((width - 1) / 16);
    const seam = diff(width - 1, 0);
    const opposite = diff(0, width / 2);
    expect(seam).toBeLessThan(interior * 2.5);
    expect(opposite).toBeGreaterThan(seam * 4);
  });

  // Los controles por celda cuentan infracciones: un `expect` por celda tarda más que el mundo.
  it.each([1, 7])('ningún tramo de río sube y su orden no baja aguas abajo (seed %i)', (seed) => {
    const w = world({ seed });
    const { water, flowDir, elevation, riverOrder } = w.raster;
    let checked = 0;
    let climbs = 0;
    let drops = 0;
    for (let i = 0; i < water.length; i++) {
      if (water[i] === Water.ocean || flowDir[i] === NO_DIR) continue;
      const j = downstream(w, i);
      if (water[j] === Water.ocean) continue;
      checked++;
      if ((elevation[j] ?? 0) > (elevation[i] ?? 0)) climbs++;
      const next = riverOrder[j] ?? 0;
      if (next > 0 && next < (riverOrder[i] ?? 0)) drops++;
    }
    expect(checked).toBeGreaterThan(10_000);
    expect({ climbs, drops }).toEqual({ climbs: 0, drops: 0 });
  });

  it('la tierra y los lagos quedan sobre el nivel del mar, y el mar debajo', () => {
    const { water, elevation } = world().raster;
    let wrong = 0;
    for (let i = 0; i < water.length; i++) {
      if ((water[i] === Water.ocean) !== (elevation[i] ?? 0) < 0) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('cada lago tiene la superficie plana', () => {
    const w = world();
    const { width, height, water, elevation } = w.raster;
    let lakes = 0;
    let steps = 0;
    for (let i = 0; i < water.length; i++) {
      if (!isLake(water[i])) continue;
      lakes++;
      const x = i % width;
      const y = (i - x) / width;
      const east = y * width + ((x + 1) % width);
      if (water[east] === water[i] && elevation[east] !== elevation[i]) steps++;
      const south = i + width;
      if (y + 1 < height && water[south] === water[i] && elevation[south] !== elevation[i]) steps++;
    }
    expect(lakes).toBeGreaterThan(0);
    expect(steps).toBe(0);
  });

  it.each([
    [2, 'continents', 0.3],
    [3, 'pangaea', 0.3],
    [4, 'archipelago', 0.2],
  ] as const)(
    'la altura no depende de la suerte: 5–20 %% de la tierra sobre 2.000 m (seed %i, %s)',
    (seed, mapType, landFraction) => {
      const { water, elevation } = world({ seed, mapType, landFraction }).raster;
      let land = 0;
      let high = 0;
      let top = 0;
      for (let i = 0; i < water.length; i++) {
        if (water[i] === Water.ocean) continue;
        const h = elevation[i] ?? 0;
        land++;
        if (h > 2000) high++;
        if (h > top) top = h;
      }
      expect(high / land).toBeGreaterThan(0.05);
      expect(high / land).toBeLessThan(0.2);
      expect(top).toBeLessThan(9000);
    },
  );

  it('las cordilleras están donde chocan placas, y las costas no copian sus bordes', () => {
    let fields: TectonicFields | undefined;
    const p: WorldParams = { seed: 2, size: 'small', mapType: 'continents', landFraction: 0.3 };
    const w = generateWorld(p, undefined, { tectonics: (f) => (fields = f) });
    if (!fields) throw new Error('la tectónica no llegó al inspector');
    const { grid, boundaryKm, convergence } = fields;
    const { width, water, elevation } = w.raster;
    const scale = width / grid.width;
    let high = 0;
    let atRange = 0;
    let coast = 0;
    let coastAtBoundary = 0;
    for (let i = 0; i < water.length; i++) {
      if (water[i] === Water.ocean) continue;
      const x = i % width;
      const y = (i - x) / width;
      const c = Math.floor(y / scale) * grid.width + Math.floor(x / scale);
      const km = boundaryKm[c] ?? 0;
      if ((elevation[i] ?? 0) > 2000) {
        high++;
        if (km < 700 && (convergence[c] ?? 0) > 0) atRange++;
      }
      if (water[y * width + ((x + 1) % width)] === Water.ocean) {
        coast++;
        if (km < 60) coastAtBoundary++;
      }
    }
    expect(atRange / high).toBeGreaterThan(0.65);
    expect(coastAtBoundary / coast).toBeLessThan(0.15);
  });

  it('todo drena: siguiendo el desagüe se llega al mar o a un lago salado', () => {
    const w = world();
    const { water, flowDir } = w.raster;
    for (let i = 0; i < water.length; i += 97) {
      if (water[i] === Water.ocean) continue;
      let c = i;
      let steps = 0;
      while (water[c] !== Water.ocean && flowDir[c] !== NO_DIR && steps < water.length) {
        c = downstream(w, c);
        steps++;
      }
      expect([Water.ocean, Water.salt]).toContain(water[c]);
    }
  });
});

describe('worldgen v2 · provincias y mares', () => {
  it('toda celda de tierra tiene provincia; el agua no; cada océano tiene zona', () => {
    const w = world({ mapType: 'archipelago', landFraction: 0.2 });
    const { water, province, seaZone } = w.raster;
    let wrong = 0;
    for (let i = 0; i < water.length; i++) {
      if ((water[i] === Water.land) !== (province[i] ?? 0) > 0) wrong++;
      if ((water[i] === Water.ocean) !== (seaZone[i] ?? 0) > 0) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('toda provincia es conexa (8-conexa, con wrap)', () => {
    const w = world({ mapType: 'archipelago', landFraction: 0.2 });
    const { width, height, province } = w.raster;
    const first = new Int32Array(w.provinces.count + 1).fill(-1);
    const cells = new Uint32Array(w.provinces.count + 1);
    for (let i = 0; i < province.length; i++) {
      const p = province[i] ?? 0;
      if (p === 0) continue;
      cells[p] = (cells[p] ?? 0) + 1;
      if ((first[p] ?? -1) < 0) first[p] = i;
    }
    const seen = new Uint8Array(province.length);
    for (let p = 1; p <= w.provinces.count; p++) {
      const stack = [first[p] ?? 0];
      seen[first[p] ?? 0] = 1;
      let reached = 0;
      while (stack.length > 0) {
        const i = stack.pop() ?? 0;
        reached++;
        const x = i % width;
        const y = (i - x) / width;
        for (let k = 0; k < 8; k++) {
          const ny = y + (D8_DY[k] ?? 0);
          if (ny < 0 || ny >= height) continue;
          const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
          if (seen[j] || province[j] !== p) continue;
          seen[j] = 1;
          stack.push(j);
        }
      }
      expect(reached, `provincia ${p}`).toBe(cells[p]);
    }
  });

  it('cantidad cerca del objetivo; el área suma la tierra; datos en rango', () => {
    const w = world();
    const p = w.provinces;
    expect(p.count).toBeGreaterThan(400 * 0.9);
    expect(p.count).toBeLessThan(400 * 1.2);
    let land = 0;
    for (const v of w.raster.water) if (v === Water.land) land++;
    let area = 0;
    for (let i = 1; i <= p.count; i++) {
      area += p.area[i] ?? 0;
      expect(p.habitability[i]).toBeGreaterThanOrEqual(0);
      expect(p.habitability[i]).toBeLessThanOrEqual(1);
      expect(p.ruggedness[i]).toBeLessThanOrEqual(1);
      expect(Math.abs(p.centroidLat[i] ?? 99)).toBeLessThanOrEqual(90);
    }
    expect(area).toBeCloseTo(land * w.raster.cellKm * w.raster.cellKm, 0);
  });

  it('el archipiélago tiene estrechos que conectan islas', () => {
    const w = world({ mapType: 'archipelago', landFraction: 0.2 });
    expect([...w.graph.kind].filter((k) => k === 1).length).toBeGreaterThan(0);
  });
});

describe('worldgen v2 · suelos, recursos y especies', () => {
  const worlds = () => [world(), world({ mapType: 'pangaea' }), world({ seed: 2 })];
  /** Celdas de tierra de cada suelo (count), con un filtro. */
  const soilCells = (w: WorldStatic, keep: (i: number) => boolean = () => true) => {
    const out = new Array<number>(Soils.rows.length).fill(0);
    w.raster.soil.forEach((s, i) => {
      if (w.raster.water[i] === Water.land && keep(i)) out[s] = (out[s] ?? 0) + 1;
    });
    return out;
  };

  it('casi todas las clases de suelo aparecen y ninguna se come el mapa', () => {
    for (const w of worlds()) {
      const cells = soilCells(w);
      const land = cells.reduce((s, x) => s + x, 0);
      expect(cells.filter((c) => c > land * 0.002).length).toBeGreaterThanOrEqual(12);
      expect(Math.max(...cells)).toBeLessThan(land * 0.5);
    }
  });
  it('el valle inundado es más fértil y más cultivable que lo que lo rodea', () => {
    for (const w of worlds()) {
      const { floodplain, fertility } = w.raster;
      let [valley, valleyCells, rest, restCells] = [0, 0, 0, 0];
      w.raster.water.forEach((v, i) => {
        if (v !== Water.land) return;
        if ((floodplain[i] ?? 0) > 100) {
          valley += fertility[i] ?? 0;
          valleyCells++;
        } else {
          rest += fertility[i] ?? 0;
          restCells++;
        }
      });
      expect(valley / valleyCells).toBeGreaterThan(1.8 * (rest / restCells));
    }
  });
  it('el loess y la tierra negra están en latitudes medias', () => {
    for (const w of worlds()) {
      const { width, height } = w.raster;
      const lat = (i: number) => Math.abs(90 - ((Math.floor(i / width) + 0.5) * 180) / height);
      const middle = soilCells(w, (i) => lat(i) > 30 && lat(i) < 62);
      const all = soilCells(w);
      for (const key of ['loess', 'blackEarth']) {
        const s = Soils.indexOf(key);
        expect((middle[s] ?? 0) / Math.max(1, all[s] ?? 0), key).toBeGreaterThan(0.85);
      }
    }
  });
  it('hierro en muchas provincias, estaño en pocas; los siete minerales están', () => {
    for (const w of worlds()) {
      const provincesWith = (key: string) => {
        const r = Resources.indexOf(key);
        return new Set(
          [...w.deposits.province].filter((_, k) => k > 0 && w.deposits.resource[k] === r),
        ).size;
      };
      const n = w.provinces.count;
      for (const r of Resources.rows.filter((x) => x.origins.length > 0))
        expect(provincesWith(r.key), r.key).toBeGreaterThan(0);
      expect(provincesWith('iron') / n).toBeGreaterThan(0.45);
      expect(provincesWith('tin') / n).toBeLessThan(0.12);
      expect(provincesWith('tin')).toBeLessThan(provincesWith('copper'));
    }
  });
  it('fracciones por provincia en rango', () => {
    const p = world().provinces;
    for (let i = 1; i <= p.count; i++) {
      for (const v of [p.fertility[i], p.stone[i], p.clay[i], p.woodland[i], p.arableFraction[i]]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
  it('cada mundo tiene con qué empezar: cereales, animales grandes y casi todas las especies', () => {
    for (const w of worlds()) {
      const all = speciesIn(w.provinces.wildSpecies.reduce((a, b) => (a | b) >>> 0, 0));
      const kinds = all.map((s) => WildSpecies.at(s).kind);
      expect(all.length).toBeGreaterThanOrEqual(18);
      expect(kinds.filter((k) => k === 'cereal').length).toBeGreaterThanOrEqual(4);
      expect(kinds.filter((k) => k === 'largeMammal').length).toBeGreaterThanOrEqual(6);
      // Y ninguna provincia las tiene todas.
      const most = Math.max(...[...w.provinces.wildSpecies].map((b) => speciesIn(b).length));
      expect(most).toBeLessThan(WildSpecies.rows.length / 2);
    }
  });
});

describe('worldgen v2 · parámetros', () => {
  it('rechaza parámetros inválidos', () => {
    const ok: WorldParams = { seed: 1, size: 'small', mapType: 'continents', landFraction: 0.3 };
    expect(() => {
      validateParams(ok);
    }).not.toThrow();
    expect(() => {
      validateParams({ ...ok, seed: -1 });
    }).toThrow(/seed/);
    expect(() => {
      validateParams({ ...ok, size: 'huge' });
    }).toThrow(/huge/);
    expect(() => {
      validateParams({ ...ok, landFraction: 0.99 });
    }).toThrow(/fracción/);
  });
});
