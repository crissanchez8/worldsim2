import { inflateSync } from 'node:zlib';
import { Biomes, Resources } from '@ws/content';
import {
  createGridWorld,
  NO_DIR,
  type TectonicFields,
  Water,
  worldParams,
  type WorldStatic,
} from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { GEO_CHECKS, passes } from './checks';
import { parseGeoArgs } from './index';
import { drawMap, MAP_KINDS } from './maps';
import { measureWorld } from './metrics';
import { encodePng } from './png';
import { failedChecks, type GeoReport, suitePasses, toMarkdown } from './report';

/** Mundo de grilla (todo tierra llana) para plantar casos a mano. */
function base(): { w: WorldStatic; t: TectonicFields } {
  const w = createGridWorld({ seed: 1, width: 8, height: 8 });
  const n = w.raster.elevation.length;
  return {
    w,
    t: {
      grid: { width: w.raster.width, height: w.raster.height },
      plate: new Uint8Array(n),
      boundaryKm: new Float32Array(n).fill(5000),
      convergence: new Float32Array(n),
    },
  };
}

describe('ws geo · métricas', () => {
  it('cordilleras: cuenta solo la tierra alta cerca de un borde que choca', () => {
    const { w, t } = base();
    w.raster.elevation.fill(100);
    for (let i = 0; i < 4; i++) w.raster.elevation[i] = 3000;
    expect(measureWorld(w, t).convergentRanges).toBe(0);
    for (const i of [0, 1, 2]) {
      t.boundaryKm[i] = 100;
      t.convergence[i] = 0.5;
    }
    t.boundaryKm[3] = 100;
    t.convergence[3] = -0.5; // se separan: no es orogenia
    const m = measureWorld(w, t);
    expect(m.convergentRanges).toBe(0.75);
    expect(m.highland).toBeCloseTo(4 / w.raster.elevation.length, 10);
  });

  it('ríos: detecta el tramo que sube, el que no termina y el recto', () => {
    const { w, t } = base();
    const { width, elevation, flow, flowDir, water } = w.raster;
    // Sin desagüe en ninguna celda: todas son callejones sin salida.
    flowDir.fill(NO_DIR);
    expect(measureWorld(w, t).riverDeadEnds).toBe(water.length);
    // Todo hacia el sur, hasta un océano en la última fila; baja de a 1 m.
    const last = water.length - width;
    for (let i = 0; i < water.length; i++) {
      flowDir[i] = 2;
      elevation[i] = w.raster.height - Math.floor(i / width);
      if (i >= last) water[i] = Water.ocean;
    }
    const ok = measureWorld(w, t);
    expect([ok.riverDeadEnds, ok.riverClimbs, ok.straightRivers]).toEqual([0, 0, 0]);
    elevation[width] = 1e6;
    expect(measureWorld(w, t).riverClimbs).toBe(1);
    // Un río grande por la primera columna: recto de punta a punta.
    for (let i = 0; i < last; i += width) flow[i] = 5000;
    const m = measureWorld(w, t);
    expect(m.straightRivers).toBe(1);
    expect(m.longestStraightKm).toBeCloseTo((w.raster.height - 1) * w.raster.cellKm, 3);
  });

  it('franjas: una fila de un solo bioma vale 1; mitad y mitad, 0,5', () => {
    const { w, t } = base();
    const { biome, width } = w.raster;
    biome.fill(Biomes.indexOf('taiga'));
    expect(measureWorld(w, t).rowBiome).toBe(1);
    for (let i = 0; i < biome.length; i++) {
      if (i % width < width / 2) biome[i] = Biomes.indexOf('tundra');
    }
    expect(measureWorld(w, t).rowBiome).toBeCloseTo(0.5, 10);
  });

  it('lagos: cuerpos de agua conexos, con wrap', () => {
    const { w, t } = base();
    const { water, width } = w.raster;
    water[0] = Water.lake;
    water[width - 1] = Water.lake; // vecina por el wrap: el mismo lago
    water[width * 3 + 4] = Water.lake;
    expect(measureWorld(w, t).lakes).toBe(2);
  });

  it('riquezas: provincias con cada mineral, especies del mundo y provincias sin ninguna', () => {
    const { w, t } = base();
    const n = w.provinces.count;
    w.provinces.wildSpecies[1] = 0b11;
    w.provinces.wildSpecies[2] = 0b110;
    w.provinces.fertility.fill(0.2);
    w.provinces.arableFraction.fill(0);
    w.provinces.arableFraction[1] = 0.5;
    w.provinces.fertility[1] = 0.9;
    const [iron, tin] = [Resources.indexOf('iron'), Resources.indexOf('tin')];
    const deposits = {
      ...w.deposits,
      count: 3,
      province: Uint16Array.from([0, 1, 1, 2]),
      resource: Uint8Array.from([0, iron, iron, tin]),
    };
    const m = measureWorld({ ...w, deposits }, t);
    expect([m.species, m.minerals]).toEqual([3, 2]);
    expect(m.barrenShare).toBeCloseTo((n - 2) / n, 10);
    // Dos yacimientos en la misma provincia cuentan una vez.
    expect(m.ironShare).toBeCloseTo(1 / n, 10);
    expect(m.tinShare).toBeCloseTo(1 / n, 10);
    // Pesa la tierra que se cultiva.
    expect(m.fertility).toBeCloseTo(0.9, 5);
  });
});

describe('ws geo · provincias', () => {
  it('mide cuánto coinciden los ríos grandes con las fronteras', () => {
    const { w, t } = base();
    const { width, province, flow } = w.raster;
    const middle = width / 2;
    const at = (river: number) =>
      measureWorld(
        {
          ...w,
          raster: {
            ...w.raster,
            // Dos provincias, oeste y este; el río baja por la columna `river`.
            province: province.map((p, i) => (p === 0 ? 0 : i % width < middle ? 1 : 2)),
            flow: flow.map((_, i) => (i % width === river ? 1e4 : 0)),
          },
        },
        t,
      );
    expect(at(middle).riverBorder).toBe(1);
    expect(at(middle / 2).riverBorder).toBe(0);
    expect(at(middle).anyBorder).toBeLessThan(1);
  });
});

describe('ws geo · criterios y reporte', () => {
  it('la suite pide el 90 % de los mundos en verde y nombra lo que falla', () => {
    const { w, t } = base();
    const m = measureWorld(w, t);
    const good = {
      ...m,
      landError: 0.01,
      highland: 0.1,
      convergentRanges: 0.8,
      desertInBand: null,
      desertPeakLat: null,
      wetRatio: 3,
      riverClimbs: 0,
      riverDeadEnds: 0,
      straightRivers: 0.05,
      rowBiome: 0.5,
      provinceKm2: [10, 20, 40, 100] as const,
      isolated: 0,
    };
    expect(passes(good)).toBe(true);
    expect(failedChecks({ ...good, straightRivers: 0.2, highland: 0.5 })).toEqual([
      'highland',
      'straightRivers',
    ]);
    // El desierto en el ecuador se tolera solo en pangeas (D87).
    const dry = { ...good, desertInBand: 0.6, desertPeakLat: 27.5 };
    expect(failedChecks({ ...dry, mapType: 'continents' })).toEqual(['desertBand']);
    expect(failedChecks({ ...dry, mapType: 'pangaea' })).toEqual([]);
    expect(failedChecks({ ...dry, mapType: 'pangaea', desertInBand: 0.5 })).toEqual(['desertBand']);
    const report = (bad: number): GeoReport => ({
      engine: 'x',
      size: 'small',
      generatedAt: '',
      results: Array.from({ length: 10 }, (_, k) => ({
        params: worldParams({ seed: k, size: 'small', mapType: 'continents', landFraction: 0.3 }),
        worldHash: '',
        worldgenMs: 1000,
        stages: {},
        metrics: k < bad ? { ...good, rowBiome: 0.9 } : good,
      })),
    });
    expect(suitePasses(report(1))).toBe(true);
    expect(suitePasses(report(2))).toBe(false);
    const md = toMarkdown(report(2), report(0));
    expect(md).toContain('8 de 10 mundos con todo en verde');
    for (const c of GEO_CHECKS) expect(md).toContain(c.label);
    // Una línea base sin una medida nueva no inventa un número.
    const { species: _, ...older } = good;
    const old = report(0);
    const before = {
      ...old,
      results: old.results.map((r) => ({ ...r, metrics: older as typeof good })),
    };
    expect(toMarkdown(report(0), before)).toMatch(/Especies silvestres \| — \| \d/);
  });

  it('reparte las semillas entre los tipos de mapa y valida los parámetros', () => {
    const o = parseGeoArgs(['--seeds', '4', '--size', 'small']);
    expect(new Set(o.worlds.map((x) => x.mapType)).size).toBeGreaterThan(1);
    expect(parseGeoArgs(['--map', 'pangaea', '--seeds', '3']).worlds.map((x) => x.mapType)).toEqual(
      ['pangaea', 'pangaea', 'pangaea'],
    );
    expect(() => parseGeoArgs(['--land', '2'])).toThrow(/landFraction = 2/);
  });

  it('dibuja cada mapa y codifica un PNG que se puede volver a leer', () => {
    const { w, t } = base();
    const { width, height } = w.raster;
    for (const kind of MAP_KINDS) {
      const rgb = drawMap(w, t, kind);
      const png = encodePng(width, height, rgb);
      expect(png.readUInt32BE(16)).toBe(width);
      const idat = png.indexOf('IDAT');
      const raw = inflateSync(png.subarray(idat + 4, idat + 4 + png.readUInt32BE(idat - 4)));
      expect(raw.length).toBe((width * 3 + 1) * height);
      expect([...raw.subarray(1, 4)]).toEqual([...rgb.subarray(0, 3)]);
    }
  });
});
