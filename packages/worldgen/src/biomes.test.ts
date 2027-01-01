// Biomas y vegetación por celda (P3.4). Los umbrales de cada bioma se prueban en `@ws/content`.
import { Biomes } from '@ws/content';
import { describe, expect, it } from 'vitest';
import { computeBiomes, localClimate, NO_BIOME } from './biomes';
import { BIOME, PLANET } from './config';
import { Water } from './hydrology';

const g = { width: 256, height: 128 };
const cellKm = PLANET.circumferenceKm / g.width;
const n = g.width * g.height;

/** Planeta de tierra pareja: solo cambian la temperatura por fila y lo que se pida. */
function planet(options: {
  rain?: number;
  temperature?: (y: number) => number;
  seed?: number;
  amplitude?: number;
  seasonality?: number;
  elevation?: number;
  floodplain?: number;
}) {
  const { rain = 900, temperature = (y) => 30 - (50 * y) / g.height, seed = 1 } = options;
  const at = (i: number) => temperature(Math.floor(i / g.width));
  const climate = {
    temperature: Float32Array.from({ length: n }, (_, i) => at(i)),
    tempAmplitude: new Float32Array(n).fill(options.amplitude ?? 10),
    precipitation: new Float32Array(n).fill(rain),
    precipSeasonality: new Float32Array(n).fill(options.seasonality ?? 0),
  };
  return computeBiomes(g, {
    elevation: new Float32Array(n).fill(options.elevation ?? 200),
    water: new Uint8Array(n).fill(Water.land),
    climate,
    local: localClimate(seed, g, cellKm, climate),
    floodplain: new Uint8Array(n).fill(options.floodplain ?? 0),
    exposed: new Uint8Array(n),
  });
}
/** Parte del planeta con un bioma (fraction). */
const share = (biome: Uint8Array, key: string) =>
  biome.reduce((s, b) => s + (b === Biomes.indexOf(key) ? 1 : 0), 0) / n;
const average = (v: Uint8Array) => v.reduce((s, x) => s + x, 0) / v.length;

describe('computeBiomes', () => {
  it('el agua no tiene bioma ni vegetación', () => {
    const climate = {
      temperature: new Float32Array(n).fill(20),
      tempAmplitude: new Float32Array(n),
      precipitation: new Float32Array(n).fill(1000),
      precipSeasonality: new Float32Array(n),
    };
    const out = computeBiomes(g, {
      elevation: new Float32Array(n),
      water: new Uint8Array(n).fill(Water.ocean),
      climate,
      local: localClimate(1, g, cellKm, climate),
      floodplain: new Uint8Array(n),
      exposed: new Uint8Array(n),
    });
    expect(out.biome.every((b) => b === NO_BIOME)).toBe(true);
    expect(out.vegetation.every((v) => v === 0)).toBe(true);
  });

  it('mismo seed, mismo resultado; otro seed, otras fronteras', () => {
    const a = planet({});
    expect(planet({}).biome).toEqual(a.biome);
    expect(planet({ seed: 2 }).biome).not.toEqual(a.biome);
  });

  it('las fronteras no siguen la isoterma: el límite de la taiga sube y baja más de 500 km', () => {
    const { biome } = planet({});
    const taiga = Biomes.indexOf('taiga');
    const first: number[] = [];
    for (let x = 0; x < g.width; x++) {
      for (let y = 0; y < g.height; y++) {
        if (biome[y * g.width + x] !== taiga) continue;
        first.push(y);
        break;
      }
    }
    expect(first).toHaveLength(g.width);
    expect((Math.max(...first) - Math.min(...first)) * cellKm).toBeGreaterThan(500);
  });

  it('la lluvia también tiene ruido: con el umbral justo, conviven taiga y desierto frío', () => {
    // A −8 °C de media y lluvia de invierno la aridez no depende de la temperatura.
    const edge = planet({ rain: 40, temperature: () => -8, amplitude: 25, seasonality: -1 }).biome;
    expect(share(edge, 'taiga')).toBeGreaterThan(0.2);
    expect(share(edge, 'coldDesert')).toBeGreaterThan(0.2);
  });

  it('usa la estación de la lluvia, la altura y las crecidas', () => {
    const mild = { rain: 800, temperature: () => 15, amplitude: 8 };
    expect(share(planet({ ...mild, seasonality: -0.5 }).biome, 'mediterranean')).toBeGreaterThan(
      0.8,
    );
    expect(share(planet({ ...mild, seasonality: 0.5 }).biome, 'mediterranean')).toBe(0);
    const cold = { temperature: () => -4, amplitude: 9 };
    expect(share(planet({ ...cold, elevation: 3000 }).biome, 'alpine')).toBeGreaterThan(0.5);
    expect(share(planet({ ...cold, elevation: 300 }).biome, 'tundra')).toBeGreaterThan(0.5);
    const wet = { rain: 1800, temperature: () => 25, amplitude: 3 };
    expect(share(planet({ ...wet, floodplain: 255 }).biome, 'wetland')).toBeGreaterThan(0.9);
    expect(share(planet(wet).biome, 'wetland')).toBe(0);
  });

  it('la vegetación crece con el agua y se apaga con el frío', () => {
    const mild = () => 18;
    const dry = average(planet({ rain: 60, temperature: mild }).vegetation);
    const half = average(planet({ rain: 500, temperature: mild }).vegetation);
    const wet = average(planet({ rain: 2500, temperature: mild }).vegetation);
    expect(dry).toBeLessThan(60);
    expect(half).toBeGreaterThan(dry + 50);
    expect(wet).toBeGreaterThan(half + 30);
    // Verano de −10 °C: por debajo de `growthFromC`, aun con el ruido.
    const frozen = planet({ rain: 2500, temperature: () => -20 - BIOME.growthFromC });
    expect(average(frozen.vegetation)).toBe(0);
  });
});
