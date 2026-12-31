// Suelos (P3.6): cada clase contra lugares reales con su suelo documentado (WRB / Soil Atlas).
import { describe, expect, it } from 'vitest';
import { aridityOf, classifySoil, Soils, type SoilSite } from './index';

interface Ground {
  slope?: number;
  flooded?: number;
  ash?: number;
  dust?: number;
  age?: number;
}

/** Media (celsius), semiamplitud, lluvia (mm), estacionalidad y material. */
function site(t: number, amp: number, p: number, s: number, ground: Ground = {}): SoilSite {
  return {
    temperature: t,
    summer: t + amp,
    winter: t - amp,
    aridity: aridityOf({ temperature: t, precipitation: p, seasonality: s }),
    seasonality: s,
    slope: 3,
    flooded: 0,
    ash: 0,
    dust: 0,
    age: 0.5,
    ...ground,
  };
}
const at = (...a: Parameters<typeof site>) => Soils.at(classifySoil(site(...a))).key;

describe('Soils', () => {
  // Quedan afuera a sabiendas: la Pampa (tierra negra sin invierno helado) y el sudeste de EE. UU.
  // (rojo viejo en clima templado); la tabla les da tierra parda.
  it.each([
    ['Groenlandia', at(-20, 14, 300, 0.2), 'glacial'],
    ['Yakutsk', at(-8, 29, 240, 0.7), 'permafrost'],
    ['Delta del Nilo', at(21, 7.5, 50, -0.8, { flooded: 0.9 }), 'alluvial'],
    ['Surgut, pantano', at(-2, 20, 650, 0.3, { slope: 0.2 }), 'peat'],
    ['Java, faldas del Kelud', at(25, 1, 1900, 0.6, { ash: 0.7 }), 'volcanic'],
    ['Andes, ladera', at(8, 3, 700, 0.6, { slope: 60 }), 'thin'],
    ['Sahara', at(24, 9, 20, 0), 'desertic'],
    ["Yan'an, meseta de loess", at(10, 14.5, 500, 0.8, { dust: 0.8 }), 'loess'],
    ['Járkov', at(8.5, 13.5, 520, 0.1), 'blackEarth'],
    ['Omaha', at(11, 14, 780, 0.6), 'blackEarth'],
    ['Harbin', at(4.5, 21, 530, 0.8), 'blackEarth'],
    ['Odesa', at(10.5, 12, 450, 0.05), 'blackEarth'],
    ['Arcángel', at(1.5, 14.5, 600, 0.2), 'podzol'],
    ['Moscú', at(5.5, 13, 700, 0.25), 'podzol'],
    ['Manaos', at(27, 1, 2300, -0.3, { age: 0.9 }), 'laterite'],
    ['Niamey', at(29, 4, 540, 1), 'redTropical'],
    ['Roma', at(16, 8, 800, -0.5), 'terraRossa'],
    ['París', at(12, 8, 640, 0), 'brownEarth'],
    ['Berlín', at(10, 10, 570, 0.15), 'brownEarth'],
    ['Seúl', at(12.5, 14, 1400, 0.8), 'brownEarth'],
  ])('%s', (_, got, want) => {
    expect(got).toBe(want);
  });

  it('la última fila no tiene condiciones: toda celda de tierra tiene suelo', () => {
    // Igualdad exacta: si la fila sumara una condición, sobraría un campo.
    expect(Soils.rows.at(-1)).toEqual({
      key: 'brownEarth',
      fertility: 0.65,
      heaviness: 0.65,
      arable: 1,
      stone: 0.2,
      clay: 0.5,
      ironstone: 0,
    });
  });

  it('los suelos de limo, ceniza, polvo y pastizal son los fértiles; los lavados y helados, no', () => {
    const f = (key: (typeof Soils.rows)[number]['key']) => Soils.at(Soils.indexOf(key)).fertility;
    const rich = Math.min(f('alluvial'), f('volcanic'), f('loess'), f('blackEarth'));
    const poor = Math.max(f('laterite'), f('podzol'), f('permafrost'), f('desertic'), f('peat'));
    expect(rich).toBeGreaterThan(f('brownEarth'));
    expect(f('brownEarth')).toBeGreaterThan(poor);
  });

  it('el loess se abre con un palo; la tierra negra espera el arado', () => {
    const h = (key: string) => Soils.at(Soils.indexOf(key)).heaviness;
    expect(h('loess')).toBeLessThan(0.3);
    expect(h('blackEarth')).toBeGreaterThan(0.6);
  });
});
