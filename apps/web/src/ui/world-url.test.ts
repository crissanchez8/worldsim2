import { createI18n } from '@ws/i18n';
import { worldParams } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { readMapParams } from '../map/params';
import { ageText, rainfallText, temperatureText } from './param-text';
import { rejectionText } from './rejection-text';
import { worldTitle } from './world-title';
import { shareUrl, worldKey, worldSearch } from './world-url';

const common = worldParams({ seed: 7, size: 'small' });
const odd = worldParams({
  seed: 7,
  mapType: 'inlandSea',
  worldAge: 0,
  temperature: -0.6,
  rainfall: 0.25,
});
const es = createI18n('es');
const en = createI18n('en');

describe('link de un mundo', () => {
  it('ida y vuelta: la URL devuelve los mismos parámetros, también un cero', () => {
    for (const p of [common, odd, { ...odd, worldAge: 1, temperature: 1, rainfall: -1 }]) {
      expect(readMapParams(worldSearch(p)).world).toEqual(p);
      const shared = new URL(shareUrl('https://x.test', p));
      expect(readMapParams(shared.search).world).toEqual(p);
      expect(readMapParams(shared.search).version).not.toBeNull();
    }
  });

  it('la edad y el clima de siempre no alargan el link', () => {
    expect(worldSearch(common)).toBe('?seed=7&size=small&map=continents&land=0.3');
    expect(worldSearch(odd, 4)).toBe(
      '?seed=7&size=medium&map=inlandSea&land=0.35&age=0&temp=-0.6&rain=0.25&load=4',
    );
  });

  it('otro parámetro u otro mundo guardado es otro mundo', () => {
    const others = [
      worldKey(common, null),
      worldKey(common, 1),
      worldKey({ ...common, worldAge: 1 }, null),
      worldKey({ ...common, temperature: 0.2 }, null),
      worldKey({ ...common, rainfall: 0.25 }, null),
    ];
    expect(new Set(others).size).toBe(others.length);
  });
});

describe('textos del planeta', () => {
  it('temperatura en grados y lluvia en porcentaje, con signo', () => {
    expect([-1, 0, 0.6].map((v) => temperatureText(es.t, es, v))).toEqual([
      '\u22125\u00a0°C',
      '0\u00a0°C',
      '+3\u00a0°C',
    ]);
    expect([-1, 0, 0.25].map((v) => rainfallText(en.t, en, v))).toEqual([
      '\u221240%',
      '0%',
      '+10%',
    ]);
  });

  it('un nombre por cada posición de la edad', () => {
    const names = [0, 0.25, 0.5, 0.75, 1].map((v) => ageText(es.t, v));
    expect(new Set(names).size).toBe(5);
    expect(names[2]).toBe('Como las de la Tierra');
  });

  it('el título cuenta la edad y el clima solo si no son los de siempre', () => {
    expect(worldTitle(es.t, es, common).details).toEqual(['Chico', 'Continentes']);
    expect(worldTitle(es.t, es, odd).details).toEqual([
      'Mediano',
      'Mar interior',
      'montañas: Recién levantadas',
      '\u22123\u00a0°C',
      'lluvia +10\u00a0%',
    ]);
  });

  it('un planeta rechazado dice por qué, con los números', () => {
    const problem = { code: 'uninhabitable', habitable: 12, minimum: 75 } as const;
    expect(rejectionText(es.t, problem)).toMatch(/12 provincias.*al menos 75/);
    expect(rejectionText(en.t, problem)).toMatch(/12 provinces.*at least 75/);
    expect(rejectionText(es.t, { code: 'param', param: 'size', value: 'x' })).toMatch(/x.*size/);
  });
});
