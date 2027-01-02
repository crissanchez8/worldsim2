import { rng } from '@ws/core';
import { describe, expect, it } from 'vitest';
import { MinHeap } from './heap';

describe('MinHeap', () => {
  it('saca por clave y, a igual clave, el ítem menor, aunque se mezclen altas y bajas', () => {
    const draw = rng.createRng(3).stream(rng.Streams.worldgenNoise).at(0, 0);
    const heap = new MinHeap(2);
    // Referencia: una lista que se ordena entera en cada baja.
    const list: [key: number, item: number][] = [];
    const sorted = () => list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (let i = 0; i < 600; i++) {
      const key = Math.floor(draw.uniform() * 12);
      const item = Math.floor(draw.uniform() * 40);
      heap.push(item, key);
      list.push([key, item]);
      if (i % 3 !== 2) continue;
      const [first] = sorted();
      expect(heap.peekKey()).toBe(first?.[0]);
      expect(heap.pop()).toBe(list.shift()?.[1]);
    }
    for (const [, item] of sorted()) expect(heap.pop()).toBe(item);
    expect(heap.size).toBe(0);
    expect(() => heap.pop()).toThrow('vacío');
  });
});
