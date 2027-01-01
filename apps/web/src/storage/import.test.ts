// Mundos guardados con otra versión del motor (D82): se reconocen antes de leer el contenido.
import { ENGINE_VERSION } from '@ws/core';
import { encodeWsim, History } from '@ws/history';
import { Sim } from '@ws/sim';
import { createGridWorld, worldParams } from '@ws/worldgen';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readImport } from './import';
import { isOutdated, MemoryWorldStore, type NewSavedWorld } from './world-store';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); // L-017

let file: Uint8Array;
beforeAll(() => {
  const world = createGridWorld({ seed: 1, width: 8, height: 4 });
  const sim = Sim.create(world);
  const history = History.start(sim);
  for (let k = 0; k < 3; k++) history.record(sim, sim.step());
  file = encodeWsim(world.params, world.hash, history.data, sim.snapshot());
});

/** El mismo archivo, como si lo hubiera escrito otra versión (mismo largo: "0.0.1"). */
function fromVersion(version: string): Uint8Array {
  expect(version).toHaveLength(ENGINE_VERSION.length);
  const copy = file.slice();
  const text = new TextDecoder('latin1').decode(copy);
  copy.set(new TextEncoder().encode(version), text.indexOf(ENGINE_VERSION));
  return copy;
}

describe('importar un .wsim', () => {
  it('uno de esta versión entra a la lista con sus datos', () => {
    const imported = readImport(file, 5);
    if (imported.kind !== 'world') throw new Error(imported.kind);
    expect(imported.meta).toMatchObject({ engineVersion: ENGINE_VERSION, savedAt: 5 });
    expect(imported.meta.size).toBe(file.length);
  });

  it('uno de otra versión se reconoce por la cabecera, aunque el contenido no se pueda leer', () => {
    const old = fromVersion('0.0.1');
    expect(readImport(old, 5)).toEqual({ kind: 'outdated', engineVersion: '0.0.1' });
  });

  it('cualquier otra cosa falla', () => {
    expect(() => readImport(new Uint8Array([1, 2, 3, 4, 5, 6]), 5)).toThrow(/wsim/);
  });
});

describe('mundos guardados de otra versión', () => {
  it('se listan y se exportan, completos con los valores de siempre', async () => {
    const store = new MemoryWorldStore();
    // Un guardado de antes de P3.11: sus parámetros no tienen edad ni clima.
    const params = { seed: 3, size: 'small', mapType: 'pangaea', landFraction: 0.3 };
    const meta = {
      params,
      worldHash: 'h',
      engineVersion: '0.7.0',
      years: 10,
      lastYear: -11_990,
      savedAt: 1,
      size: 3,
    } as unknown as NewSavedWorld;
    const id = await store.save(meta, new Uint8Array([1, 2, 3]));
    const [listed] = await store.list();
    expect(listed?.params).toEqual(worldParams(params));
    expect(listed && isOutdated(listed)).toBe(true);
    const loaded = await store.load(id);
    expect(loaded?.meta.params).toEqual(worldParams(params));
    expect([...(loaded?.file ?? [])]).toEqual([1, 2, 3]);
    expect(isOutdated({ engineVersion: ENGINE_VERSION })).toBe(false);
  });
});
