import { worldParams } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { parseGeoArgs } from './geo/index';
import { parseHealthArgs } from './health/index';
import { parseRunArgs } from './run';
import { describeWorld } from './world-args';

const FLAGS = '--size small --map inlandSea --land 0.4 --age 0 --temp -0.6 --rain 0.25'.split(' ');
const ASKED = {
  size: 'small',
  mapType: 'inlandSea',
  landFraction: 0.4,
  worldAge: 0,
  temperature: -0.6,
  rainfall: 0.25,
};

describe('opciones del mundo en la línea de comandos', () => {
  it('run, health y geo leen las mismas', () => {
    const run = parseRunArgs(['--seed', '3', ...FLAGS]);
    expect(run.world).toEqual({ kind: 'generated', params: { seed: 3, ...ASKED } });
    const many = ['--seed-list', '3,4', ...FLAGS];
    const expected = [3, 4].map((seed) => ({ seed, ...ASKED }));
    expect(parseHealthArgs(many).worlds).toEqual(expected);
    expect(parseGeoArgs(many).worlds).toEqual(expected);
  });

  it('sin opciones, el mundo de siempre; la tierra es la que sugiere el tipo de mapa', () => {
    expect(parseHealthArgs(['--seeds', '1']).worlds).toEqual([worldParams({ seed: 1 })]);
    expect(parseHealthArgs(['--seeds', '1', '--map', 'archipelago']).worlds[0]?.landFraction).toBe(
      0.2,
    );
  });

  it('geo reparte las semillas entre los seis tipos', () => {
    const types = parseGeoArgs(['--seeds', '12']).worlds.map((w) => w.mapType);
    expect(new Set(types).size).toBe(6);
    expect(types.slice(0, 6)).toEqual(types.slice(6));
  });

  it('rechaza lo que no sirve, en los tres', () => {
    for (const parse of [parseRunArgs, parseHealthArgs, parseGeoArgs]) {
      expect(() => parse(['--age', '2'])).toThrow(/worldAge = 2/);
      expect(() => parse(['--temp', 'frio'])).toThrow(/temperature = NaN/);
    }
  });

  it('la descripción nombra la edad y el clima solo si no son los de siempre', () => {
    expect(describeWorld(worldParams({ seed: 1 }))).toBe(
      'medium · continents · tierra 0.3 · seed 1',
    );
    expect(describeWorld({ seed: 3, ...ASKED })).toBe(
      'small · inlandSea · tierra 0.4 · edad 0 · temperatura -0.6 · lluvia 0.25 · seed 3',
    );
  });
});
