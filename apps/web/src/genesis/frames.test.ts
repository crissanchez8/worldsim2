import { createGridWorld, generateWorld, type WorldgenSnapshot, worldParams } from '@ws/worldgen';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  frameBuffers,
  type GenesisMessage,
  pick,
  recordGenesis,
  shoreField,
  shrink,
} from './frames';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 }); // L-017

describe('grillas', () => {
  it('shrink promedia por bloques y no agranda', () => {
    const source = Float32Array.from({ length: 32 }, (_, i) => i); // 8 × 4
    const half = shrink(source, 8, 4);
    expect(half.width).toBe(4);
    expect([...half.data]).toEqual([4.5, 6.5, 8.5, 10.5, 20.5, 22.5, 24.5, 26.5]);
    expect([...shrink(source, 8, 4, 2).data.slice(0, 2)]).toEqual([9, 13]);
    expect([...shrink(source, 8, 64).data]).toEqual([...source]);
  });

  it('pick elige una celda de cada bloque, sin inventar ids', () => {
    const ids = Uint16Array.from({ length: 32 }, (_, i) => i);
    expect([...pick(8, 4, ids).data]).toEqual([0, 2, 4, 6, 16, 18, 20, 22]);
  });

  it('la costa cruza el cero entre tierra y mar, también si el lago está bajo el nivel del mar', () => {
    const field = shoreField([-3000, -10, 10, 3000]);
    expect([...field].map(Math.sign)).toEqual([-1, -1, 1, 1]);
    expect(field[0]).toBe(-1);
    expect(field[3]).toBe(1);
    expect(shoreField([-50], new Uint8Array([0]))[0]).toBeGreaterThan(0);
  });
});

describe('recordGenesis', () => {
  const messages: GenesisMessage[] = [];
  const params = worldParams({ seed: 3, size: 'small' });
  let world: ReturnType<typeof generateWorld>;
  beforeAll(() => {
    let now = 0;
    // Cada consulta al reloj avanza 200 ms: se copia una de cada dos.
    const record = recordGenesis(
      (m) => messages.push(m),
      () => (now += 200),
    );
    world = generateWorld(params, undefined, record);
  });

  it('no cambia el mundo: misma huella con génesis y sin ella', () => {
    expect(world.hash).toBe(generateWorld(params).hash);
  });

  it('manda un resultado final de cada acto, en orden', () => {
    const acts = messages.flatMap((m) => (m.act === 'names' || m.still ? [m.act] : []));
    expect(acts).toEqual([
      'plates',
      'mountains',
      'erosion',
      'climate',
      'rivers',
      'biomes',
      'soils',
      'provinces',
      'names',
    ]);
    expect(messages.some((m) => m.act === 'mountains' && !m.still)).toBe(true);
  });

  it('las copias son propias: pasarlas a otro hilo no toca el mundo', () => {
    const owned = new Set<ArrayBufferLike>(
      Object.values(world.raster).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer] : [])),
    );
    for (const message of messages) {
      const buffers = frameBuffers(message);
      expect(buffers.length, message.act).toBeGreaterThan(0);
      expect(new Set(buffers).size).toBe(buffers.length);
      for (const buffer of buffers) expect(owned.has(buffer)).toBe(false);
    }
  });

  it('los nombres son los mares y océanos del mundo, dentro del mapa', () => {
    const names = messages.at(-1);
    if (names?.act !== 'names') throw new Error('faltan los nombres');
    expect(names.seas.length).toBeGreaterThan(0);
    for (const s of names.seas) {
      expect(world.places.name).toContain(s.name);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(1);
      expect(s.y).toBeLessThanOrEqual(1);
    }
  });
});

it('sin tierra ni ríos no falla', () => {
  const grid = createGridWorld({ seed: 1, width: 4, height: 2 });
  const sent: GenesisMessage[] = [];
  const record = recordGenesis(
    (m) => sent.push(m),
    () => 0,
  );
  const { width, height, water, flow, flowDir } = grid.raster;
  const snapshot: WorldgenSnapshot = {
    stage: 'hydrology',
    raster: { width, height, water: water.map(() => 1), flow, flowDir },
  };
  record(snapshot);
  expect(sent[0]?.act === 'rivers' && sent[0].rivers).toEqual([]);
});
