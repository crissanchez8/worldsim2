// Mecanismos del clima (P3.3) en mundos de juguete, donde se sabe qué tiene que pasar. La
// comparación con la Tierra está en `tools/cli/src/earth`.
import { describe, expect, it, vi } from 'vitest';
import { coarseClimate, type CoarseClimate, computeClimate } from './climate';
import { CLIMATE, CLIMATE_SWING, PLANET } from './config';
import { currentAnomaly } from './temperature';
import { transport } from './transport';
import { convergenceOf, windFrom, zonalPressure } from './wind';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const g = { width: 512, height: 256 };
const cellKm = PLANET.circumferenceKm / g.width;
const row = (lat: number) => Math.floor(((90 - lat) / 180) * g.height);

/** Tierra en las cajas [oeste, este, sur, norte] (celdas y grados), con altura opcional. */
function world(
  boxes: readonly (readonly [number, number, number, number])[],
  height: (x: number, lat: number) => number = () => 200,
) {
  const elevation = new Float32Array(g.width * g.height).fill(-4000);
  const ocean = new Uint8Array(g.width * g.height).fill(1);
  for (const [west, east, south, north] of boxes) {
    for (let y = 0; y < g.height; y++) {
      const lat = 90 - ((y + 0.5) * 180) / g.height;
      if (lat < south || lat > north) continue;
      for (let x = west; x < east; x++) {
        elevation[y * g.width + x] = height(x, lat);
        ocean[y * g.width + x] = 0;
      }
    }
  }
  return { elevation, ocean };
}
const run = (w: ReturnType<typeof world>, options = {}) =>
  computeClimate(g, w.elevation, w.ocean, cellKm, options);

/** Promedio en una caja. */
function mean(
  f: ArrayLike<number>,
  west: number,
  east: number,
  south: number,
  north: number,
): number {
  let sum = 0;
  let cells = 0;
  for (let y = row(north); y <= row(south); y++) {
    for (let x = west; x < east; x++) {
      sum += f[y * g.width + x] ?? 0;
      cells++;
    }
  }
  return sum / cells;
}

describe('transporte por el viento', () => {
  const n = g.width * g.height;
  const none = new Float64Array(n);
  it('sin ganancias ni pérdidas, un campo parejo sigue parejo', () => {
    const wind = { u: new Float64Array(n).fill(400), v: new Float64Array(n) };
    const f = new Float64Array(n).fill(3);
    transport(g, cellKm, wind, new Float64Array(g.height).fill(50_000), none, none, f, 4);
    expect(Math.max(...f.subarray(0, 2000))).toBeCloseTo(3, 6);
  });

  it('cae como exp(−x / (viento · tiempo)) a sotavento de una fuente', () => {
    const wind = { u: new Float64Array(n).fill(400), v: new Float64Array(n) };
    const source = new Float64Array(n);
    const sink = new Float64Array(n).fill(0.1);
    const y = 128 * g.width;
    source[y + 100] = 1e3;
    sink[y + 100] = 1e3; // fija f = 1 en la celda
    const f = new Float64Array(n);
    transport(g, cellKm, wind, new Float64Array(g.height), source, sink, f, 8);
    // 40 celdas ≈ 3.130 km; con 400 km/día y 1/10 por día, e^−0,78 (el esquema lo suaviza algo).
    expect(f[y + 140]).toBeGreaterThan(0.44);
    expect(f[y + 140]).toBeLessThan(0.48);
    expect(f[y + 99]).toBeLessThan(0.05);
  });
});

describe('vientos', () => {
  const pressure = new Float64Array(g.width * g.height);
  for (let y = 0; y < g.height; y++) {
    pressure.fill(
      zonalPressure(90 - ((y + 0.5) * 180) / g.height, 0),
      y * g.width,
      (y + 1) * g.width,
    );
  }
  const wind = windFrom(g, cellKm, pressure);
  const at = (f: Float64Array, lat: number) => f[row(lat) * g.width] ?? 0;

  it('alisios del este hacia el ecuador y vientos del oeste en latitudes medias', () => {
    for (const s of [1, -1]) {
      expect(at(wind.u, 15 * s)).toBeLessThan(0);
      expect(at(wind.u, 50 * s)).toBeGreaterThan(0);
      // `v` crece hacia el sur: al norte del ecuador, hacia el ecuador es > 0.
      expect(at(wind.v, 15 * s) * s).toBeGreaterThan(0);
    }
  });

  it('el aire se junta en el ecuador y se separa en los subtrópicos', () => {
    const c = convergenceOf(g, cellKm, wind);
    expect(at(c, 0)).toBeGreaterThan(0);
    expect(at(c, 33)).toBeLessThan(0);
  });
});

describe('clima en un continente de prueba', () => {
  // De 20° S a 65° N y unos 7.800 km de ancho.
  const flat = run(world([[200, 300, -20, 65]]));

  it('valores finitos y en rango', () => {
    let bad = 0;
    for (let i = 0; i < g.width * g.height; i++) {
      const p = flat.precipitation[i] ?? Number.NaN;
      const s = flat.precipSeasonality[i] ?? Number.NaN;
      const t = flat.temperature[i] ?? Number.NaN;
      const a = flat.tempAmplitude[i] ?? Number.NaN;
      if (!(p >= CLIMATE.minPrecipMm && p < 15_000)) bad++;
      if (!(s >= -1 && s <= 1 && t > -60 && t < 45 && a >= 0 && a < 40)) bad++;
    }
    expect(bad).toBe(0);
  });

  it('el subtrópico es más seco que el ecuador y que las latitudes medias', () => {
    const dry = mean(flat.precipitation, 200, 240, 22, 30);
    expect(mean(flat.precipitation, 200, 300, -4, 4)).toBeGreaterThan(2 * dry);
    expect(mean(flat.precipitation, 200, 240, 48, 58)).toBeGreaterThan(1.5 * dry);
  });

  it('en el subtrópico la costa oeste (agua fría) es más seca que la este', () => {
    const west = mean(flat.precipitation, 200, 212, 22, 30);
    const east = mean(flat.precipitation, 288, 300, 22, 30);
    expect(east).toBeGreaterThan(1.5 * west);
  });

  it('el interior tiene inviernos más duros que la costa oeste, donde entra el viento del mar', () => {
    const coast = mean(flat.tempAmplitude, 200, 206, 50, 60);
    expect(mean(flat.tempAmplitude, 270, 290, 50, 60)).toBeGreaterThan(coast + 6);
  });

  it('los trópicos lejos del ecuador reciben la lluvia en verano', () => {
    expect(mean(flat.precipSeasonality, 220, 290, 10, 16)).toBeGreaterThan(0.4);
    expect(mean(flat.precipSeasonality, 220, 290, -16, -10)).toBeGreaterThan(0.4);
  });

  it('una cordillera deja húmedo el lado del viento y seco el otro', () => {
    const range = (x: number) => (x >= 214 && x < 220 ? 3500 : 200);
    const wall = run(world([[200, 300, -20, 65]], range));
    const box = [45, 58] as const;
    const wet =
      mean(wall.precipitation, 212, 216, ...box) / mean(flat.precipitation, 212, 216, ...box);
    const dry =
      mean(wall.precipitation, 222, 240, ...box) / mean(flat.precipitation, 222, 240, ...box);
    expect(wet).toBeGreaterThan(1);
    expect(dry).toBeLessThan(0.85);
  });

  it('la altura enfría 6,5 grados por km', () => {
    const high = run(world([[200, 300, -20, 65]], () => 2200));
    const drop =
      mean(flat.temperature, 240, 260, 30, 40) - mean(high.temperature, 240, 260, 30, 40);
    expect(drop).toBeCloseTo(13, 1);
  });

  it('los parámetros globales mueven la temperatura y la lluvia', () => {
    const w = world([[200, 300, -20, 65]]);
    const warm = run(w, { temperature: 1 });
    const wet = run(w, { rainfall: 1 });
    const box = [220, 280, 40, 50] as const;
    expect(mean(warm.temperature, ...box) - mean(flat.temperature, ...box)).toBeCloseTo(
      CLIMATE_SWING.temperatureC,
      3,
    );
    expect(mean(wet.precipitation, ...box) / mean(flat.precipitation, ...box)).toBeCloseTo(
      1 + CLIMATE_SWING.rainfall,
      3,
    );
  });
});

// Cada umbral está a mitad de camino entre lo medido con el mecanismo y sin él.
describe('cada mecanismo deja su marca', () => {
  /** Lluvia anual (mm) de la grilla del clima, antes del detalle por ladera. */
  const annual = (c: CoarseClimate) => {
    const [a, b, d] = c.seasons;
    return Float64Array.from(
      a?.rain ?? [],
      (x, j) => ((x + 2 * (b?.rain[j] ?? 0) + (d?.rain[j] ?? 0)) / 4) * 365.25,
    );
  };
  const range = (x: number) => (x >= 214 && x < 220 ? 3500 : 200);
  const box = [200, 300, -20, 65] as const;
  const flatWorld = world([box]);
  const wallWorld = world([box], range);
  const sea = world([]);
  const flat = annual(coarseClimate(g, flatWorld.elevation, flatWorld.ocean, cellKm));
  const wall = annual(coarseClimate(g, wallWorld.elevation, wallWorld.ocean, cellKm));
  const aqua = annual(coarseClimate(g, sea.elevation, sea.ocean, cellKm));

  it('corrientes: frías en la costa oeste a 24°, cálidas en la este; al revés a 58°', () => {
    const anomaly = currentAnomaly(
      g,
      cellKm,
      Float64Array.from(flatWorld.ocean, (o) => 1 - o),
    );
    expect(mean(anomaly, 190, 198, 20, 28)).toBeLessThan(-0.5);
    expect(mean(anomaly, 302, 310, 20, 28)).toBeGreaterThan(0.5);
    expect(mean(anomaly, 190, 198, 55, 61)).toBeGreaterThan(0.5);
    expect(mean(anomaly, 302, 310, 55, 61)).toBeLessThan(-0.5);
  });

  it('el aire sobre agua fría casi no llueve', () => {
    expect(mean(flat, 190, 198, 20, 28) / mean(flat, 302, 310, 20, 28)).toBeLessThan(0.15);
  });

  it('el aire que sube una ladera descarga: más del doble que en el llano', () => {
    expect(mean(wall, 213, 215, 45, 58) / mean(flat, 213, 215, 45, 58)).toBeGreaterThan(2);
  });

  it('el detalle fino moja la cara del viento y seca la otra', () => {
    const fine = run(wallWorld).precipitation;
    expect(mean(fine, 213, 215, 45, 58) / mean(wall, 213, 215, 45, 58)).toBeGreaterThan(1.2);
    expect(mean(fine, 219, 221, 45, 58) / mean(wall, 219, 221, 45, 58)).toBeLessThan(0.8);
  });

  it('la vegetación devuelve agua: el interior templado no queda seco', () => {
    expect(mean(flat, 270, 290, 45, 55) / mean(flat, 200, 206, 45, 55)).toBeGreaterThan(0.28);
  });

  it('en un planeta de agua: lluvia donde el aire se junta, seco donde baja', () => {
    const at = (south: number, north: number) => mean(aqua, 0, g.width, south, north);
    expect(at(-3, 3) / at(12, 16)).toBeGreaterThan(1.7);
    expect(at(27, 31) / at(43, 47)).toBeLessThan(0.7);
  });
});

describe('simetrías', () => {
  it('el mundo espejado de norte a sur da el clima espejado', () => {
    const a = run(world([[100, 180, 10, 60]]));
    const b = run(world([[100, 180, -60, -10]]));
    let worst = 0;
    for (let y = 0; y < g.height; y++) {
      for (let x = 100; x < 180; x += 5) {
        const p = a.precipitation[y * g.width + x] ?? 0;
        const q = b.precipitation[(g.height - 1 - y) * g.width + x] ?? 0;
        worst = Math.max(worst, Math.abs(p - q) / (p + q));
      }
    }
    // No es exacto: los barridos del transporte arrancan siempre por el norte.
    expect(worst).toBeLessThan(0.03);
  });

  it('girar el mundo no cambia el clima (no hay costura en el borde del mapa)', () => {
    const a = run(world([[100, 180, 10, 60]]));
    const elevation = new Float32Array(g.width * g.height).fill(-4000);
    const ocean = new Uint8Array(g.width * g.height).fill(1);
    const w = world([[100, 180, 10, 60]]);
    const turn = 380; // el continente queda partido por el borde
    for (let i = 0; i < elevation.length; i++) {
      const x = i % g.width;
      const j = i - x + ((x + turn) % g.width);
      elevation[j] = w.elevation[i] ?? 0;
      ocean[j] = w.ocean[i] ?? 0;
    }
    const b = computeClimate(g, elevation, ocean, cellKm);
    let worst = 0;
    for (let i = 0; i < elevation.length; i++) {
      const x = i % g.width;
      const j = i - x + ((x + turn) % g.width);
      const [p, q] = [a.precipitation[i] ?? 0, b.precipitation[j] ?? 0];
      worst = Math.max(worst, Math.abs(p - q) / (p + q));
    }
    // Lo que queda sin converger en la peor celda; una costura daría saltos mucho mayores.
    expect(worst).toBeLessThan(0.05);
  });
});
