// Suelos por celda (P3.6). Qué clase toca en cada clima se prueba en `@ws/content`.
import { Biomes, Soils } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { PLANET } from './config';
import { Water } from './hydrology';
import { computeSoils, dustField, NO_SOIL, type SoilInput, surfaceAge } from './soils';

vi.setConfig({ testTimeout: 60_000 }); // L-017

const g = { width: 256, height: 128 };
const cellKm = PLANET.circumferenceKm / g.width;
const n = g.width * g.height;
const coarse = { width: 64, height: 32 };
const EQUATOR = (g.height / 2) * g.width;

interface Options {
  temperature?: number;
  amplitude?: number;
  rain?: number;
  biome?: string;
  vegetation?: (x: number) => number;
  flooded?: number;
  ash?: number;
  orogen?: number;
  elevation?: (i: number) => number;
  /** km por día, hacia el este. */
  wind?: number;
  water?: number;
  worldAge?: number;
}

/** Planeta parejo: cambia solo lo que se pida. */
function planet(o: Options = {}): SoilInput {
  const byte = (v: number) => new Uint8Array(n).fill(Math.round(v * 255));
  const temperature = o.temperature ?? 26;
  const rain = o.rain ?? 1800;
  return {
    elevation: Float32Array.from({ length: n }, (_, i) => o.elevation?.(i) ?? 200),
    water: new Uint8Array(n).fill(o.water ?? Water.land),
    climate: {
      temperature: new Float32Array(n).fill(temperature),
      tempAmplitude: new Float32Array(n).fill(o.amplitude ?? 3),
      precipitation: new Float32Array(n).fill(rain),
      precipSeasonality: new Float32Array(n),
    },
    local: {
      temperature: new Float64Array(n).fill(temperature),
      precipitation: new Float64Array(n).fill(rain),
    },
    wind: {
      grid: coarse,
      cellKm: PLANET.circumferenceKm / coarse.width,
      u: new Float64Array(coarse.width * coarse.height).fill(o.wind ?? 0),
      v: new Float64Array(coarse.width * coarse.height),
    },
    biome: new Uint8Array(n).fill(Biomes.indexOf(o.biome ?? 'savanna')),
    vegetation: Uint8Array.from({ length: n }, (_, i) => o.vegetation?.(i % g.width) ?? 200),
    floodplain: byte(o.flooded ?? 0),
    volcanism: byte(o.ash ?? 0),
    geology: { orogen: byte(o.orogen ?? 0), oldOrogen: byte(0), basin: byte(0) },
    exposed: new Uint8Array(n),
    worldAge: o.worldAge ?? 0.5,
  };
}
const soils = (o: Options, seed = 1) => computeSoils(seed, g, cellKm, planet(o));
const mean = (v: ArrayLike<number>, from = 0, to = v.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += v[i] ?? 0;
  return s / (to - from);
};
const keyAt = (soil: Uint8Array, i: number) => Soils.at(soil[i] ?? 0).key;

describe('surfaceAge', () => {
  it('un escudo tropical es viejo; montaña, ceniza y hielo lo renuevan', () => {
    expect(surfaceAge(0, 0, 0, 0, 5)).toBe(1);
    expect(surfaceAge(1, 0, 0, 0, 5)).toBe(0);
    expect(surfaceAge(0, 0, 0, 1, 5)).toBe(0);
    expect(surfaceAge(0, 0, 0, 0, -65)).toBe(0);
  });
  it('una cordillera gastada y una cuenca renuevan a medias', () => {
    for (const age of [surfaceAge(0, 1, 0, 0, 5), surfaceAge(0, 0, 1, 0, 5)]) {
      expect(age).toBeGreaterThan(0.2);
      expect(age).toBeLessThan(0.8);
    }
  });
});

describe('edad del mundo', () => {
  it('la lluvia cálida lavó más los suelos de un mundo viejo; donde no llueve, da igual', () => {
    const fertility = (worldAge: number, rain: number, biome: string) =>
      mean(soils({ worldAge, rain, biome }).fertility);
    const wet = [0, 0.5, 1].map((age) => fertility(age, 3000, 'tropicalForest'));
    expect(wet[0]).toBeGreaterThan(1.1 * (wet[1] ?? 0));
    expect(wet[1]).toBeGreaterThan(1.1 * (wet[2] ?? 0));
    expect(wet[2]).toBeGreaterThan(0);
    expect(fertility(1, 100, 'hotDesert')).toBe(fertility(0, 100, 'hotDesert'));
  });
});

describe('dustField', () => {
  /** Franja pelada en el cuarto oeste; el resto, pasto. */
  const desert = (x: number) => (x < g.width / 4 ? 0 : 255);
  const row = (coarse.height / 2) * coarse.width;

  it('cae a sotavento del desierto, no a barlovento', () => {
    const dust = dustField(1, g, cellKm, planet({ vegetation: desert, wind: 600 }));
    const lee = dust[row + coarse.width / 4 + 2] ?? 0;
    const windward = dust[row + coarse.width - 3] ?? 0;
    expect(lee).toBeGreaterThan(3 * windward);
  });
  it('un planeta con pasto en todos lados no tiene polvo en el trópico', () => {
    const dust = dustField(1, g, cellKm, planet({ vegetation: () => 255, wind: 600 }));
    expect(dust[row]).toBeLessThan(0.01);
  });
  it('el borde del hielo deja polvo en latitudes medias, con lóbulos y según la semilla', () => {
    const at = (seed: number) => {
      const dust = dustField(seed, g, cellKm, planet({ vegetation: () => 255 }));
      // 38°: el borde de la franja; en el medio, sin mar que lo diluya, el polvo satura.
      const y = Math.round(((90 - 38) / 180) * coarse.height);
      return dust.slice(y * coarse.width, (y + 1) * coarse.width);
    };
    const line = at(1);
    expect(Math.max(...line)).toBeGreaterThan(0.3);
    expect(Math.min(...line)).toBeLessThan(0.5 * Math.max(...line));
    expect(at(2)).not.toEqual(line);
  });
  it('sobre tierra alta no hay harina de roca', () => {
    const o = { vegetation: () => 255 };
    const low = dustField(1, g, cellKm, planet(o));
    const high = dustField(1, g, cellKm, planet({ ...o, elevation: () => 2500 }));
    expect(Math.max(...high)).toBeLessThan(0.01 * Math.max(...low));
  });
});

describe('computeSoils', () => {
  it('el agua no tiene suelo ni fertilidad', () => {
    const out = soils({ water: Water.ocean });
    expect(out.soil.every((s) => s === NO_SOIL)).toBe(true);
    expect(out.fertility.every((f) => f === 0)).toBe(true);
    expect(out.arable.every((a) => a === 0)).toBe(true);
  });
  it('mismo seed, mismo resultado; otro seed, otras manchas', () => {
    expect(soils({})).toEqual(soils({}));
    expect(soils({}, 2).fertility).not.toEqual(soils({}).fertility);
  });
  it('en el trópico húmedo la edad separa laterita de rojo tropical, y la laterita rinde menos', () => {
    const old = soils({});
    const young = soils({ orogen: 1 });
    expect(keyAt(old.soil, EQUATOR)).toBe('laterite');
    expect(keyAt(young.soil, EQUATOR)).toBe('redTropical');
    expect(mean(old.fertility)).toBeLessThan(0.7 * mean(young.fertility));
  });
  it('la lluvia lava los suelos viejos: mismo suelo, más lluvia, menos fertilidad', () => {
    const eq = [EQUATOR, EQUATOR + g.width] as const;
    const wet = soils({ rain: 2600 });
    const drier = soils({ rain: 900 });
    expect(keyAt(wet.soil, EQUATOR)).toBe(keyAt(drier.soil, EQUATOR));
    expect(mean(wet.fertility, ...eq)).toBeLessThan(0.9 * mean(drier.fertility, ...eq));
  });
  it('el valle de un río en pleno desierto se cultiva; el desierto, no', () => {
    const desert = { rain: 20, biome: 'hotDesert', vegetation: () => 0 };
    const valley = soils({ ...desert, flooded: 1 });
    expect(keyAt(valley.soil, EQUATOR)).toBe('alluvial');
    expect(mean(valley.arable)).toBeGreaterThan(0.5);
    expect(mean(soils(desert).arable)).toBeLessThan(0.05);
  });
  it('sin verano, el limo no se cultiva', () => {
    const cold = soils({ temperature: 0, amplitude: 5, flooded: 1, biome: 'tundra' });
    expect(mean(cold.arable)).toBeLessThan(0.05);
  });
  it('la ceniza da suelo volcánico, y más tierra cultivable que la laterita', () => {
    const ash = soils({ ash: 0.8 });
    expect(keyAt(ash.soil, EQUATOR)).toBe('volcanic');
    expect(mean(ash.arable)).toBeGreaterThan(1.2 * mean(soils({}).arable));
  });
  it('en una ladera empinada queda poco suelo', () => {
    const steep = soils({ elevation: (i) => (i % 2) * 60 * cellKm });
    expect(keyAt(steep.soil, EQUATOR + 1)).toBe('thin');
    expect(mean(steep.arable)).toBeLessThan(0.3 * mean(soils({}).arable));
  });
  it('la tierra negra pide invierno helado', () => {
    const steppe = { temperature: 10, rain: 550, biome: 'grassland' };
    expect(keyAt(soils({ ...steppe, amplitude: 14 }).soil, EQUATOR)).toBe('blackEarth');
    expect(keyAt(soils({ ...steppe, amplitude: 8 }).soil, EQUATOR)).toBe('brownEarth');
  });
  it('el loess se junta donde hay pasto que frene el polvo, no en el desierto que lo suelta', () => {
    // Mitad pelada y mitad con pasto, bajo el mismo clima y con viento hacia el pasto.
    const half = soils({
      temperature: 10,
      amplitude: 8,
      rain: 400,
      wind: 600,
      vegetation: (x) => (x < g.width / 2 ? 0 : 200),
    });
    const shareOf = (from: number) => {
      let c = 0;
      for (let x = from; x < from + 24; x++) if (keyAt(half.soil, EQUATOR + x) === 'loess') c++;
      return c / 24;
    };
    expect(shareOf(g.width / 2)).toBeGreaterThan(0.8);
    expect(shareOf(g.width / 2 - 24)).toBe(0);
  });
  it('nunca se cultiva todo', () => {
    const best = soils({ ash: 0.8, biome: 'grassland', temperature: 20, rain: 1000 });
    expect(Math.max(...best.arable)).toBeLessThanOrEqual(Math.fround(0.85));
  });
});
