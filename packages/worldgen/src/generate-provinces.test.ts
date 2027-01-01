// Provincias, mares, nombres, suelos y recursos sobre mundos generados (P3.6–P3.10).
import { Resources, Soils, WildSpecies } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import {
  D8_DX,
  D8_DY,
  hashWorldStatic,
  PLACE_KINDS,
  neighborsOf,
  seaLevelAt,
  speciesIn,
  Water,
  type WorldStatic,
} from './index';
import { world } from './test-worlds';

// Generar un mundo chico tarda ~1 s; algunos tests generan varios.
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

describe('worldgen v2 · provincias y mares', () => {
  it('toda celda de tierra tiene provincia; lagos y mar hondo, no; cada océano tiene zona', () => {
    const w = world({ mapType: 'archipelago', landFraction: 0.2 });
    const { water, province, seaZone, elevation } = w.raster;
    let wrong = 0;
    for (let i = 0; i < water.length; i++) {
      // En la plataforma que estuvo en seco puede haber o no.
      const shelf = water[i] === Water.ocean && (elevation[i] ?? 0) >= seaLevelAt(-12000);
      if (!shelf && (water[i] === Water.land) !== (province[i] ?? 0) > 0) wrong++;
      if ((water[i] === Water.ocean) !== (seaZone[i] ?? 0) > 0) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('una provincia es un solo pedazo de tierra más, a lo sumo, islotes', () => {
    const w = world({ mapType: 'archipelago', landFraction: 0.2 });
    const { width, height, province, cellKm } = w.raster;
    const largest = new Float64Array(w.provinces.count + 1);
    const pieces: { readonly p: number; readonly km2: number }[] = [];
    const seen = new Uint8Array(province.length);
    for (let start = 0; start < province.length; start++) {
      const p = province[start] ?? 0;
      if (p === 0 || seen[start]) continue;
      const stack = [start];
      seen[start] = 1;
      let cells = 0;
      while (stack.length > 0) {
        const i = stack.pop() ?? 0;
        cells++;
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
      const km2 = cells * cellKm * cellKm;
      pieces.push({ p, km2 });
      largest[p] = Math.max(largest[p] ?? 0, km2);
    }
    const loose = pieces.filter(({ p, km2 }) => km2 < (largest[p] ?? 0));
    const mean = pieces.reduce((sum, { km2 }) => sum + km2, 0) / w.provinces.count;
    expect(loose.length).toBeGreaterThan(0);
    for (const { p, km2 } of loose) expect(km2, `provincia ${p}`).toBeLessThan(0.12 * mean);
  });

  it.each(['continents', 'archipelago', 'pangaea'] as const)(
    'sin gigantes ni provincias perdidas en el mar: %s',
    (mapType) => {
      const w = world({ mapType });
      const { count, area } = w.provinces;
      const sizes = [...area.subarray(1)].sort((a, b) => a - b);
      const mean = sizes.reduce((a, b) => a + b, 0) / count;
      expect((sizes.at(-1) ?? 0) / mean).toBeLessThan(6);
      let alone = 0;
      for (let p = 1; p <= count; p++) if (w.graph.offsets[p] === w.graph.offsets[p + 1]) alone++;
      // En el mundo chico hay casi las mismas islas y muchas menos provincias (en el mediano, ≤ 5 %).
      expect(alone / count).toBeLessThan(0.12);
    },
  );

  it('el asiento de cada provincia cae en su tierra; cada zona marítima tiene su mar', () => {
    const w = world({ mapType: 'archipelago' });
    const { province, width } = w.raster;
    for (let p = 1; p <= w.provinces.count; p++) {
      const cell = (w.provinces.seatY[p] ?? 0) * width + (w.provinces.seatX[p] ?? 0);
      expect(province[cell]).toBe(p);
    }
    for (let z = 1; z <= w.seaZones.count; z++) {
      const kind = PLACE_KINDS[w.places.kind[w.seaZones.sea[z] ?? 0] ?? -1];
      expect(['ocean', 'sea']).toContain(kind);
    }
  });

  it('cada provincia y cada lugar tienen un nombre propio que no se repite', () => {
    for (const mapType of ['continents', 'archipelago'] as const) {
      const w = world({ mapType });
      const names = [...w.provinces.name.slice(1), ...w.places.name.slice(1)];
      expect(names.length).toBe(w.provinces.count + w.places.count);
      expect(new Set(names).size).toBe(names.length);
      for (const kind of ['ocean', 'range', 'river'] as const)
        expect(w.places.kind.subarray(1).includes(PLACE_KINDS.indexOf(kind)), kind).toBe(true);
    }
  });

  it('los nombres cuentan en el hash', () => {
    const w = world();
    const name = w.provinces.name.map((v, p) => (p === 1 ? `${v}x` : v));
    expect(hashWorldStatic({ ...w, provinces: { ...w.provinces, name } })).not.toBe(w.hash);
  });

  it('cantidad cerca del objetivo; el área suma la tierra; datos en rango', () => {
    const w = world();
    const p = w.provinces;
    const permanent = p.floodYear.subarray(1).filter((y) => y === 0).length;
    expect(permanent).toBeGreaterThan(400 * 0.9);
    expect(permanent).toBeLessThan(400 * 1.2);
    let land = 0;
    for (const v of w.raster.water) if (v === Water.land) land++;
    let area = 0;
    for (let i = 1; i <= p.count; i++) {
      if (p.floodYear[i] === 0) area += p.area[i] ?? 0;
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

describe('worldgen v2 · provincias inundables', () => {
  const worlds = () => [world(), world({ mapType: 'archipelago' }), world({ mapType: 'pangaea' })];

  it('las permanentes van primero y solo ellas tienen tierra de hoy', () => {
    for (const w of worlds()) {
      const { count, floodYear } = w.provinces;
      const first = floodYear.subarray(1).findIndex((y) => y !== 0) + 1;
      expect(first).toBeGreaterThan(1);
      for (let p = first; p <= count; p++) {
        expect(floodYear[p]).toBeGreaterThan(-12000);
        expect(floodYear[p]).toBeLessThan(0);
      }
      let wrong = 0;
      w.raster.province.forEach((p, i) => {
        if (w.raster.water[i] === Water.land && p >= first) wrong++;
      });
      expect(wrong).toBe(0);
    }
  });

  it('el mar la cubre el año en que pasa la mitad de sus celdas', () => {
    for (const w of worlds()) {
      const { count, floodYear } = w.provinces;
      const cells = new Float64Array(count + 1);
      const now = new Float64Array(count + 1);
      const before = new Float64Array(count + 1);
      w.raster.province.forEach((p, i) => {
        const year = floodYear[p] ?? 0;
        if (year === 0) return;
        const elevation = w.raster.elevation[i] ?? 0;
        cells[p] = (cells[p] ?? 0) + 1;
        if (elevation < seaLevelAt(year)) now[p] = (now[p] ?? 0) + 1;
        if (elevation < seaLevelAt(year - 1)) before[p] = (before[p] ?? 0) + 1;
      });
      for (let p = 1; p <= count; p++) {
        if (floodYear[p] === 0) continue;
        expect((now[p] ?? 0) / (cells[p] ?? 1), `provincia ${p}`).toBeGreaterThan(0.5);
        expect((before[p] ?? 0) / (cells[p] ?? 1), `provincia ${p}`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('desde cada una se llega a una permanente por el grafo, y no guardan yacimientos', () => {
    for (const w of worlds()) {
      const { count, floodYear } = w.provinces;
      const safe = new Set<number>();
      const queue: number[] = [];
      for (let p = 1; p <= count; p++) if (floodYear[p] === 0) queue.push(p);
      for (const p of queue) {
        if (safe.has(p)) continue;
        safe.add(p);
        queue.push(...neighborsOf(w.graph, p));
      }
      expect(safe.size).toBe(count);
      expect([...w.deposits.province].filter((p) => floodYear[p] !== 0)).toEqual([]);
    }
  });

  it('heredan especies de sus vecinas; el hielo cubre las tierras frías y nunca el trópico', () => {
    for (const w of worlds()) {
      const { count, floodYear, wildSpecies } = w.provinces;
      let alive = 0;
      for (let p = 1; p <= count; p++) {
        if (floodYear[p] === 0 || wildSpecies[p] === 0) continue;
        alive++;
        const around = [...neighborsOf(w.graph, p)].reduce(
          (all, q) => all | (wildSpecies[q] ?? 0),
          0,
        );
        expect(((wildSpecies[p] ?? 0) & ~around) >>> 0, `provincia ${p}`).toBe(0);
      }
      expect(alive).toBeGreaterThan(0);
      const { width, height, ice, temperature } = w.raster;
      let [icy, tropical] = [0, 0];
      ice.forEach((v, i) => {
        if (v === 0) return;
        icy++;
        const lat = Math.abs(90 - ((Math.floor(i / width) + 0.5) * 180) / height);
        if (lat < 23 && (temperature[i] ?? 0) > 15) tropical++;
      });
      expect(icy).toBeGreaterThan(0);
      expect(tropical).toBe(0);
    }
  });

  it('el año de inundación y el hielo cuentan en el hash', () => {
    const w = world();
    const floodYear = w.provinces.floodYear.slice();
    floodYear[w.provinces.count] = -1;
    expect(hashWorldStatic({ ...w, provinces: { ...w.provinces, floodYear } })).not.toBe(w.hash);
    const ice = w.raster.ice.slice();
    ice[0] = (ice[0] ?? 0) ^ 1;
    expect(hashWorldStatic({ ...w, raster: { ...w.raster, ice } })).not.toBe(w.hash);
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
