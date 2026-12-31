// Especies silvestres (P3.8): cada una tiene que poder vivir donde de verdad se domesticó.
import { describe, expect, it } from 'vitest';
import { type Habitat, toleratesClimate, WildSpecies } from './index';

/** Media (celsius), semiamplitud, lluvia (mm) y estacionalidad. */
const at = (t: number, amp: number, rain: number, seasonality: number): Habitat => ({
  temperature: t,
  summer: t + amp,
  winter: t - amp,
  rain,
  seasonality,
});
const PLACES = {
  diyarbakir: at(16, 14, 490, -0.7),
  wuhan: at(17, 12.5, 1270, 0.4),
  balsas: at(24, 3, 1000, 0.8),
  hebei: at(13, 15, 550, 0.8),
  gedaref: at(29, 4, 600, 1),
  ayacucho: at(9, 3, 700, 0.7),
  benin: at(27, 2, 1300, 0.3),
  rondonia: at(25.5, 1.5, 1900, 0.6),
  botai: at(2, 18, 330, 0.3),
  nubia: at(28, 6, 120, 0.9),
  arabia: at(27, 8, 60, -0.3),
  gobi: at(4, 20, 120, 0.8),
  puna: at(6, 3, 700, 0.6),
  assam: at(24, 6, 2000, 0.7),
  chiangMai: at(26, 4, 1150, 0.7),
  poland: at(8, 10, 600, 0.2),
  sahara: at(24, 9, 5, 0),
  manaus: at(27, 1, 2300, -0.3),
  yakutsk: at(-8, 29, 240, 0.7),
  aldan: at(-6, 27, 660, 0.6),
};
type Place = keyof typeof PLACES;
const lives = (key: string, place: Place) =>
  toleratesClimate(WildSpecies.indexOf(key), PLACES[place]);

describe('WildSpecies', () => {
  it.each<[string, Place, Place]>([
    ['wheat', 'diyarbakir', 'manaus'],
    ['barley', 'diyarbakir', 'benin'],
    ['rice', 'wuhan', 'diyarbakir'],
    ['maize', 'balsas', 'hebei'],
    ['millet', 'hebei', 'benin'],
    ['sorghum', 'gedaref', 'poland'],
    ['potato', 'ayacucho', 'manaus'],
    ['yam', 'benin', 'ayacucho'],
    ['cassava', 'rondonia', 'hebei'],
    ['lentil', 'diyarbakir', 'wuhan'],
    ['bean', 'balsas', 'botai'],
    ['soybean', 'hebei', 'balsas'],
    ['cattle', 'diyarbakir', 'yakutsk'],
    ['buffalo', 'assam', 'diyarbakir'],
    ['sheep', 'diyarbakir', 'benin'],
    ['goat', 'diyarbakir', 'manaus'],
    ['horse', 'botai', 'assam'],
    ['donkey', 'nubia', 'botai'],
    ['camel', 'arabia', 'poland'],
    ['camel', 'gobi', 'assam'],
    ['llama', 'puna', 'wuhan'],
    ['pig', 'wuhan', 'arabia'],
    ['pig', 'poland', 'botai'],
    ['chicken', 'chiangMai', 'poland'],
    ['goose', 'poland', 'gedaref'],
  ])('%s vive en %s y no en %s', (key, home, away) => {
    expect(lives(key, home)).toBe(true);
    expect(lives(key, away)).toBe(false);
  });

  it('en el Sahara extremo y en la taiga helada no vive ninguna', () => {
    // Aldán (Yakutia) tiene veranos de 21 °C y lluvia de sobra: lo que no deja es el año entero.
    for (const s of WildSpecies.rows) {
      expect(lives(s.key, 'sahara'), s.key).toBe(false);
      expect(lives(s.key, 'aldan'), s.key).toBe(false);
    }
  });
  it('entran en los 32 bits de una provincia', () => {
    expect(WildSpecies.rows.length).toBeLessThanOrEqual(32);
  });
  it('hay de todos los tipos, y animales de tiro, de montura y de lana', () => {
    const rows = WildSpecies.rows;
    expect(new Set(rows.map((s) => s.kind)).size).toBe(5);
    for (const use of ['traction', 'mount', 'fibre'] as const)
      expect(rows.filter((s) => s.uses.includes(use)).length).toBeGreaterThanOrEqual(3);
  });
});
