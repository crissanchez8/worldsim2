// El clima del motor sobre la Tierra (D78). Los umbrales son del test, no del modelo: dicen qué se
// le exige a cualquier versión futura.
import { describe, expect, it, vi } from 'vitest';
import { compareEarth } from './index';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

describe('ws earth · clima contra la lluvia medida', () => {
  const { report, climate, elevation } = compareEarth();
  const rain = (key: string) => report.rows.find((r) => r.key === key)?.model ?? Number.NaN;
  const season = (key: string) => report.rows.find((r) => r.key === key)?.modelSeason ?? Number.NaN;

  it('las 27 regiones se ordenan como en la realidad', () => {
    expect(report.rows).toHaveLength(27);
    expect(report.correlation).toBeGreaterThan(0.8);
    expect(report.typicalFactor).toBeLessThan(1.7);
  });

  it('hay desiertos donde los hay: Sahara, Arabia, Gobi', () => {
    for (const key of ['sahara', 'arabia', 'gobi']) expect(rain(key), key).toBeLessThan(330);
  });

  it('y selva donde la hay: Amazonia e Indonesia, más que cualquier región templada', () => {
    for (const key of ['amazon', 'indonesia']) {
      expect(rain(key), key).toBeGreaterThan(1500);
      expect(rain(key), key).toBeGreaterThan(rain('westernEurope'));
    }
  });

  it('las montañas y el viento secan: costa noroeste contra pradera, India contra Tíbet', () => {
    expect(rain('northwestCoast')).toBeGreaterThan(1.8 * rain('prairie'));
    expect(rain('india')).toBeGreaterThan(2.5 * rain('tibet'));
  });

  it('el monzón llueve en verano y el Mediterráneo no', () => {
    for (const key of ['india', 'sahel', 'northernAustralia']) {
      expect(season(key), key).toBeGreaterThan(0.5);
    }
    expect(season('iberiaMaghreb')).toBeLessThan(0.1);
    expect(season('dryWesternUS')).toBeLessThan(0);
  });

  it('la tierra cultivable es la que estima la FAO: más de 4.000 M ha de 14.900 (D105)', () => {
    expect(report.land.arable).toBeGreaterThan(0.24);
    expect(report.land.arable).toBeLessThan(0.31);
  });

  it('y la tierra alta cae en el rango que se les pide a los mundos', () => {
    expect(report.land.highland).toBeGreaterThan(0.05);
    expect(report.land.highland).toBeLessThan(0.2);
  });

  it('la temperatura distingue costa e interior a la misma latitud', () => {
    const at = (lat: number, lon: number) => {
      const y = Math.floor(((90 - lat) / 180) * 512);
      const x = Math.floor((((lon + 360) % 360) / 360) * 1024);
      const i = y * 1024 + x;
      expect(elevation[i], `${lat}, ${lon} es tierra`).toBeGreaterThan(0);
      return { mean: climate.temperature[i] ?? 0, amplitude: climate.tempAmplitude[i] ?? 0 };
    };
    // Valores climatológicos conocidos, con margen de unos grados.
    const yakutsk = at(62, 129.7);
    const bergen = at(60.5, 6.5);
    expect(yakutsk.mean).toBeLessThan(-4);
    expect(yakutsk.amplitude).toBeGreaterThan(22);
    expect(bergen.mean).toBeGreaterThan(yakutsk.mean + 8);
    expect(bergen.amplitude).toBeLessThan(12);
    expect(at(-4, 16).amplitude).toBeLessThan(3);
  });
});
