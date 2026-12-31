import { createI18n } from '@ws/i18n';
import { PLACE_KINDS, type PlaceKind, type PlaceStatic } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { placeName } from './place-name';

const kinds: readonly PlaceKind[] = ['ocean', 'sea', 'range', 'river'];
const places: PlaceStatic = {
  count: kinds.length,
  name: ['', 'Ara', 'Zitete', 'Husomou', 'Luju'],
  kind: Uint8Array.from([0, ...kinds.map((k) => PLACE_KINDS.indexOf(k))]),
  x: new Float32Array(5),
  y: new Float32Array(5),
  size: new Float32Array(5),
};

describe('placeName', () => {
  it('el nombre es el mismo en los dos idiomas; el tipo se traduce', () => {
    const names = (language: 'es' | 'en') =>
      kinds.map((_, k) => placeName(createI18n(language).t, { places }, k + 1));
    expect(names('es')).toEqual(['Océano Ara', 'Mar Zitete', 'Montes Husomou', 'Río Luju']);
    expect(names('en')).toEqual(['Ara Ocean', 'Zitete Sea', 'Husomou Mountains', 'Luju River']);
  });

  it('sin lugar, el agua es "Océano"', () => {
    expect(placeName(createI18n('es').t, { places }, 0)).toBe('Océano');
  });
});
