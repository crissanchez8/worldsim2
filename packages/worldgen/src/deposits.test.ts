// Yacimientos (P3.7) sobre planetas parejos: cuántos salen, dónde y con qué contenido.
import { type DepositOrigin, Innovations, Resources, Soils } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { PLANET } from './config';
import { computeDeposits, type DepositInput, depositsOf, suitability } from './deposits';
import { Water } from './hydrology';

// Un planeta entero por caso: bajo `pnpm check` los 5 s por defecto no alcanzan (L-017).
vi.setConfig({ testTimeout: 60_000 });

const PLANET_M_KM2 = (PLANET.circumferenceKm * PLANET.circumferenceKm) / 2 / 1e6;
const DRY = 40;

interface Options {
  width?: number;
  orogen?: number;
  oldOrogen?: number;
  basin?: number;
  ash?: number;
  flow?: number;
  rain?: number;
  temperature?: number;
  soil?: string;
  water?: (x: number) => number;
  elevation?: (i: number, cellKm: number) => number;
  /** Provincias en franjas verticales (count). */
  provinces?: number;
}

function planet(o: Options = {}) {
  const width = o.width ?? 256;
  const g = { width, height: width / 2 };
  const n = g.width * g.height;
  const cellKm = PLANET.circumferenceKm / width;
  const byte = (v = 0) => new Uint8Array(n).fill(Math.round(v * 255));
  const provinces = o.provinces ?? 1;
  const water = Uint8Array.from({ length: n }, (_, i) => o.water?.(i % width) ?? Water.land);
  const input: DepositInput = {
    elevation: Float32Array.from({ length: n }, (_, i) => o.elevation?.(i, cellKm) ?? 200),
    water,
    climate: {
      temperature: new Float32Array(n).fill(o.temperature ?? 20),
      tempAmplitude: new Float32Array(n),
      precipitation: new Float32Array(n).fill(o.rain ?? 1500),
      precipSeasonality: new Float32Array(n),
    },
    flow: new Float32Array(n).fill(o.flow ?? 0),
    soil: new Uint8Array(n).fill(Soils.indexOf(o.soil ?? 'brownEarth')),
    volcanism: byte(o.ash),
    geology: { orogen: byte(o.orogen), oldOrogen: byte(o.oldOrogen), basin: byte(o.basin) },
    province: Uint16Array.from({ length: n }, (_, i) =>
      water[i] === Water.land ? 1 + Math.floor(((i % width) * provinces) / width) : 0,
    ),
  };
  return { g, cellKm, input, provinces };
}
const find = (o: Options, seed = 1) => {
  const p = planet(o);
  return computeDeposits(seed, p.g, p.cellKm, p.provinces, p.input);
};
const idsOf = (d: ReturnType<typeof find>, key: string) =>
  Array.from({ length: d.count }, (_, k) => k + 1).filter(
    (k) => d.resource[k] === Resources.indexOf(key),
  );
const count = (o: Options, key: string, seed = 1) => idsOf(find(o, seed), key).length;

describe('Resources', () => {
  it('la técnica que pide cada recurso existe', () => {
    for (const r of Resources.rows) {
      if (r.technology !== undefined)
        expect(Innovations.indexOf(r.technology)).toBeGreaterThanOrEqual(0);
    }
  });
  it('piedra, arcilla y madera no son yacimientos: se miden por provincia', () => {
    const spread = Resources.rows.filter((r) => r.origins.length === 0).map((r) => r.key);
    expect(spread).toEqual(['stone', 'clay', 'timber']);
  });
});

describe('suitability', () => {
  const at = (origin: DepositOrigin, o: Options) => {
    const p = planet(o);
    return suitability(p.g, p.cellKm, p.input, origin, p.g.width * (p.g.height / 2));
  };
  it.each<[DepositOrigin, Options, Options]>([
    ['arc', { orogen: 1, ash: 1 }, { orogen: 1 }],
    ['collision', { orogen: 1 }, { orogen: 1, ash: 1 }],
    ['oldRange', { oldOrogen: 1 }, { orogen: 1 }],
    ['shield', {}, { basin: 1 }],
    ['basin', { basin: 1 }, {}],
    ['placer', { flow: 500, orogen: 0.5 }, { flow: 500 }],
    ['placer', { flow: 500, orogen: 0.5 }, { orogen: 0.5 }],
    ['evaporite', { rain: DRY, basin: 1 }, { rain: 1500, basin: 1 }],
    ['weathering', { soil: 'laterite' }, { soil: 'loess' }],
  ])('%s: donde se forma y donde no', (origin, yes, no) => {
    expect(at(origin, yes)).toBeGreaterThan(0.1);
    expect(at(origin, no)).toBe(0);
  });
  it('la salina pide costa, sequía y calor', () => {
    const coast = (x: number) => (x === 255 ? Water.ocean : Water.land);
    expect(at('saltCoast', { water: coast, rain: DRY })).toBeGreaterThan(0.1);
    expect(at('saltCoast', { rain: DRY })).toBe(0);
    expect(at('saltCoast', { water: coast, rain: 3000 })).toBe(0);
    expect(at('saltCoast', { water: coast, rain: DRY, temperature: 2 })).toBe(0);
  });
});

describe('computeDeposits', () => {
  it('la cantidad es la densidad de la tabla, y no depende de la resolución', () => {
    // Todo el planeta es laterita: el hierro de ese origen, más el del escudo.
    const iron = Resources.at(Resources.indexOf('iron'));
    const density = iron.origins
      .filter((o) => o.origin === 'weathering' || o.origin === 'shield')
      .reduce((s, o) => s + o.density, 0);
    for (const width of [256, 512]) {
      const got = count({ width, soil: 'laterite' }, 'iron') / PLANET_M_KM2;
      expect(got / density).toBeGreaterThan(0.93);
      expect(got / density).toBeLessThan(1.07);
    }
  });
  it('las salinas de una costa larga tampoco dependen de la resolución', () => {
    const coast = (width: number) =>
      count({ width, rain: DRY, water: (x) => (x < width / 2 ? 1 : 0) }, 'salt');
    const inland = (width: number) =>
      count({ width, rain: DRY, water: (x) => (x < width / 2 ? 2 : 0) }, 'salt');
    const a = coast(256) - inland(256);
    const b = coast(512) - inland(512);
    expect(a).toBeGreaterThan(20);
    expect(b / a).toBeGreaterThan(0.6);
    expect(b / a).toBeLessThan(1.6);
  });
  it('sin montañas viejas ni jóvenes no hay cobre, estaño ni plata; con cuenca hay carbón', () => {
    expect(count({}, 'tin') + count({}, 'silver') + count({}, 'coal')).toBe(0);
    expect(count({ oldOrogen: 1 }, 'tin')).toBeGreaterThan(50);
    expect(count({ basin: 1 }, 'coal')).toBeGreaterThan(200);
  });
  it('el estaño se junta en pocas regiones; el hierro está en todas', () => {
    // Parte de los yacimientos en el cuarto más rico de 72 regiones de 30° × 30°, en un mundo que es
    // todo cordillera vieja.
    const d = find({ oldOrogen: 1 });
    const inRichest = (key: string) => {
      const regions = new Array<number>(72).fill(0);
      const ids = idsOf(d, key);
      for (const k of ids) {
        const i = d.cell[k] ?? 0;
        const r =
          Math.floor(((i % 256) * 12) / 256) + 12 * Math.floor((Math.floor(i / 256) * 6) / 128);
        regions[r] = (regions[r] ?? 0) + 1;
      }
      regions.sort((a, b) => b - a);
      return regions.slice(0, 18).reduce((s, x) => s + x, 0) / ids.length;
    };
    expect(inRichest('tin')).toBeGreaterThan(0.7);
    expect(inRichest('iron')).toBeLessThan(0.4);
  });
  it('concentrarse no lo hace desaparecer: en promedio queda buena parte de la densidad', () => {
    const density = Resources.byKey('tin').origins.find((o) => o.origin === 'oldRange')?.density;
    const seeds = [1, 2, 3, 4];
    const mean = seeds.reduce((s, x) => s + count({ oldOrogen: 1 }, 'tin', x), 0) / seeds.length;
    const share = mean / ((density ?? 0) * PLANET_M_KM2);
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(1.3);
  });
  it('mismo seed, mismos yacimientos; otro seed, otros', () => {
    expect(find({ orogen: 1 })).toEqual(find({ orogen: 1 }));
    expect(find({ orogen: 1 }, 2).cell).not.toEqual(find({ orogen: 1 }).cell);
  });
  it('en el agua no hay nada', () => {
    expect(find({ orogen: 1, water: () => Water.lake }).count).toBe(0);
  });
  it('el contenido ronda la mediana de la tabla y se dispersa', () => {
    const d = find({ basin: 1 });
    const tons = idsOf(d, 'coal')
      .map((k) => d.quantity[k] ?? 0)
      .sort((a, b) => a - b);
    const median = tons[tons.length >> 1] ?? 0;
    expect(median / 500e6).toBeGreaterThan(0.75);
    expect(median / 500e6).toBeLessThan(1.33);
    expect((tons.at(-1) ?? 0) / median).toBeGreaterThan(10);
  });
  it('la accesibilidad respeta la tabla y sube donde la ladera destapa la veta', () => {
    const mean = (o: Options) => {
      const d = find(o);
      const all = idsOf(d, 'coal').map((k) => d.accessibility[k] ?? 0);
      expect(Math.min(...all)).toBeGreaterThanOrEqual(0.1);
      expect(Math.max(...all)).toBeLessThanOrEqual(0.9);
      return all.reduce((s, x) => s + x, 0) / all.length;
    };
    const steep = mean({ basin: 1, elevation: (i, km) => (i % 2) * 60 * km });
    expect(steep).toBeGreaterThan(mean({ basin: 1 }) + 0.2);
  });
  it('se listan por provincia, en orden de recurso', () => {
    const d = find({ basin: 1, provinces: 7 });
    let total = 0;
    for (let p = 1; p <= 7; p++) {
      const ids = depositsOf(d, p);
      total += ids.length;
      expect(ids.every((k) => d.province[k] === p)).toBe(true);
      const kinds = ids.map((k) => d.resource[k] ?? 0);
      expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
    }
    expect(total).toBe(d.count);
    expect(depositsOf(d, 0)).toEqual([]);
  });
});
