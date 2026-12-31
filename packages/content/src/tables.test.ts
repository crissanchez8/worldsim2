import { describe, expect, it } from 'vitest';
import {
  aridityOf,
  Biomes,
  type BiomeSite,
  classifyBiome,
  Eras,
  Innovations,
  MapTypes,
  SettlementLevels,
  WorldSizes,
} from './index';

describe('Biomes', () => {
  /** Media (celsius), semiamplitud, lluvia (mm), estacionalidad, altura (m), inundado (fraction). */
  const site = (t: number, amp: number, p: number, s: number, h = 100, f = 0): BiomeSite => ({
    temperature: t,
    amplitude: amp,
    precipitation: p,
    seasonality: s,
    elevation: h,
    flooded: f,
  });
  const at = (...a: Parameters<typeof site>) => Biomes.at(classifyBiome(site(...a))).key;

  it('la última fila no tiene condiciones: toda celda de tierra tiene bioma', () => {
    const last = Biomes.rows.at(-1);
    // Igualdad exacta: si la fila sumara una condición, sobraría un campo.
    expect(last).toEqual({
      key: 'tropicalForest',
      habitability: 0.45,
      arable: 0.2,
      trees: 1,
      moveCost: 2.2,
    });
  });

  it('son las 14 clases de D77', () => {
    expect(Biomes.rows).toHaveLength(14);
  });

  // Climas de lugares conocidos, en valores redondeados.
  it.each([
    ['Groenlandia', at(-20, 14, 300, 0.2, 2500), 'ice'],
    ['Alpes, 2.800 m', at(-2, 8, 1500, 0.1, 2800), 'alpine'],
    ['Taimir', at(-13, 21, 270, 0.4), 'tundra'],
    ['Yakutsk', at(-8, 29, 240, 0.7), 'taiga'],
    ['Berlín', at(10, 10, 570, 0.15), 'temperateForest'],
    ['Nashville', at(16, 11, 1250, 0), 'temperateForest'],
    ['Omaha', at(11, 14, 780, 0.6), 'grassland'],
    ['Astaná', at(4, 18, 320, 0.4), 'steppe'],
    ['Roma', at(16, 8, 800, -0.5), 'mediterranean'],
    ['Gobi', at(4, 20, 120, 0.8), 'coldDesert'],
    ['Sahara', at(24, 9, 20, 0), 'hotDesert'],
    ['Niamey', at(29, 4, 540, 1), 'savanna'],
    ['Bombay', at(27, 3, 2200, 1), 'tropicalForest'],
    ['Calcuta', at(26, 5, 1600, 0.9), 'monsoonForest'],
    ['Manaos', at(27, 1, 2300, -0.3), 'tropicalForest'],
    ['París', at(12, 8, 640, 0), 'temperateForest'],
    ['Moscú', at(5.5, 13, 700, 0.25), 'temperateForest'],
    ['Seúl', at(12.5, 14, 1400, 0.8), 'temperateForest'],
    ['Budapest', at(11, 11, 550, 0.1), 'grassland'],
    ['Odesa', at(10.5, 12, 450, 0.05), 'grassland'],
    ['Harbin', at(4.5, 21, 530, 0.8), 'grassland'],
    ['Dodge City', at(13, 13, 550, 0.5), 'steppe'],
    ['Ulán Bator', at(0, 20, 270, 0.85), 'taiga'],
    ['Santiago de Chile', at(14.5, 6, 340, -0.8), 'mediterranean'],
    ['Pantanal', at(25, 3, 1300, 0.6, 100, 0.7), 'wetland'],
  ])('%s', (_, got, want) => {
    expect(got).toBe(want);
  });

  it('la aridez usa el calor: los mismos 400 mm secan más en un clima cálido', () => {
    expect(aridityOf(site(5, 12, 400, 0))).toBeGreaterThan(1);
    expect(aridityOf(site(26, 5, 400, 0))).toBeLessThan(0.7);
  });

  it('cada bioma de la tabla es alcanzable', () => {
    const seen = new Set<number>();
    for (let t = -30; t <= 32; t += 2) {
      for (let p = 0; p <= 4000; p += 100) {
        for (const amp of [2, 12, 25]) {
          for (const s of [-0.6, 0, 0.8]) {
            for (const h of [0, 3500]) {
              for (const f of [0, 0.9]) seen.add(classifyBiome(site(t, amp, p, s, h, f)));
            }
          }
        }
      }
    }
    expect(seen.size).toBe(Biomes.rows.length);
  });
});

describe('MapTypes y WorldSizes', () => {
  it('las placas continentales no superan a las placas', () => {
    for (const m of MapTypes.rows) expect(m.continents).toBeLessThanOrEqual(m.plates);
  });

  it('los anchos son potencias de 2 (el render repite texturas que dividen el ancho)', () => {
    for (const s of WorldSizes.rows) expect(s.width & (s.width - 1)).toBe(0);
  });
});

describe('Innovations, Eras y SettlementLevels', () => {
  it('cada prerrequisito existe y está antes en la tabla (grafo acíclico)', () => {
    Innovations.rows.forEach((row, i) => {
      for (const pre of row.prerequisites) expect(Innovations.indexOf(pre)).toBeLessThan(i);
    });
  });

  it('entran en el bitset de 32 bits de Province.knownInnovations', () => {
    expect(Innovations.rows.length).toBeLessThanOrEqual(32);
  });

  it('los requisitos de asentamiento y las entradas de era existen', () => {
    for (const row of Innovations.rows) {
      if (row.requires.settlement) SettlementLevels.indexOf(row.requires.settlement);
    }
    for (const era of Eras.rows) for (const key of era.enteredBy) Innovations.indexOf(key);
    expect(Eras.rows[0]?.enteredBy).toEqual([]);
  });

  it('los niveles de asentamiento crecen', () => {
    const mins = SettlementLevels.rows.map((r) => r.minUrban);
    expect([...mins].sort((a, b) => a - b)).toEqual(mins);
  });
});
