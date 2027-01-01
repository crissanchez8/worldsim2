import { rng } from '@ws/core';
import { worldParams } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { DEFAULT_VERTICAL_EXAGGERATION } from './config';
import { DEFAULT_SEED, parseSeed, readMapParams } from './params';

describe('parámetros de la URL', () => {
  it('sin parámetros: mundo mediano de continentes, semilla por defecto, WebGPU automático', () => {
    const p = readMapParams('');
    expect(p.world).toEqual({
      seed: DEFAULT_SEED,
      size: 'medium',
      mapType: 'continents',
      landFraction: 0.3,
      worldAge: 0.5,
      temperature: 0,
      rainfall: 0,
    });
    expect(p.backend).toBe('auto');
    expect(p.exaggeration).toBe(DEFAULT_VERTICAL_EXAGGERATION);
    expect(p.colors).toBe('political');
    expect(p.tour).toBe(false);
    expect(p.repeat).toBe(1);
    expect(p.load).toBeNull();
    expect(readMapParams('?load=3').load).toBe(3);
    expect(readMapParams('?load=x').load).toBeNull();
    expect(p.version).toBeNull();
    expect(readMapParams('?seed=3&v=0.1.3').version).toBe('0.1.3');
  });

  it('lee mundo, backend y medición; descarta valores inválidos', () => {
    const p = readMapParams(
      '?seed=42&size=small&map=archipelago&backend=webgl2&tour=1&repeat=4&lod=0&exaggeration=10&colors=relief',
    );
    expect(p.world).toEqual(
      worldParams({ seed: 42, size: 'small', mapType: 'archipelago', landFraction: 0.2 }),
    );
    expect([p.backend, p.tour, p.repeat, p.forcedLod, p.exaggeration, p.colors]).toEqual([
      'webgl2',
      true,
      4,
      0,
      10,
      'relief',
    ]);
    const bad = readMapParams(
      '?size=huge&map=x&land=2&age=7&temp=-1.5&rain=x&repeat=999&lod=9&colors=rojo&dpr=-1',
    );
    expect(bad.world).toEqual(worldParams({ seed: DEFAULT_SEED }));
    expect(bad.world.size).toBe('medium');
    expect(bad.world.mapType).toBe('continents');
    expect(bad.world.landFraction).toBe(0.3);
    expect([bad.repeat, bad.forcedLod, bad.colors, bad.dpr]).toEqual([1, null, 'political', null]);
  });

  it('la semilla puede ser un número u32 o un texto', () => {
    expect(parseSeed('7')).toBe(7);
    expect(parseSeed('4294967295')).toBe(4294967295);
    expect(parseSeed('4294967296')).toBe(rng.seedFromString('4294967296'));
    expect(parseSeed('Tierra Media')).toBe(rng.seedFromString('Tierra Media'));
    expect(parseSeed(null)).toBe(DEFAULT_SEED);
  });
});
