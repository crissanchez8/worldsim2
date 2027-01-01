import { MAP } from '@ws/ui/tokens';
import { describe, expect, it } from 'vitest';
import type { Field } from './frames';
import { paintPlanet, type PlanetSoFar, resize } from './paint';

const W = 64;
const H = W / 2;
const field = (value: (x: number, y: number) => number): Field => ({
  width: W,
  data: Float32Array.from({ length: W * H }, (_, i) => value(i % W, Math.floor(i / W))),
});
const isLand = (x: number) => x >= 16 && x < 48;
/** Un continente chato en el medio, con un lago. */
const planet: PlanetSoFar = {
  elevation: field((x) => (isLand(x) ? 0 : -4200)),
  shore: field((x) => (isLand(x) ? 1 : -1)),
  lake: field((x, y) => (Math.abs(x - 32) < 4 && Math.abs(y - 16) < 4 ? 1 : 0)),
  rain: field(() => 2600),
};
const pixel = (p: ReturnType<typeof paintPlanet>, x: number, y: number) =>
  [...p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 3)] as number[];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const near = (a: readonly number[], b: readonly number[]) =>
  Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))));

describe('resize', () => {
  it('conserva un campo parejo y da la vuelta al mundo', () => {
    const flat = resize(
      field(() => 7),
      W * 2,
      H * 2,
    );
    expect(Math.max(...flat.map((v) => Math.abs(v - 7)))).toBeLessThan(1e-4);
    // Una marca en la última columna se ve también en la primera.
    const edge = resize(
      field((x) => (x === W - 1 ? 1 : 0)),
      W,
      H,
    );
    expect(edge[0]).toBeGreaterThan(0.1);
  });
});

describe('paintPlanet', () => {
  it('usa los colores del Design System para el mar, la tierra y los lagos', () => {
    const p = paintPlanet(planet, 'rivers', W * 4, 1);
    expect([p.width, p.height]).toEqual([W * 4, H * 4]);
    expect(near(pixel(p, 11, 11), rgb(MAP.water.deep))).toBeLessThan(6);
    expect(near(pixel(p, 90, 20), rgb(MAP.land[0][1]))).toBeLessThan(6);
    expect(near(pixel(p, 128, 64), rgb(MAP.water.lake))).toBeLessThan(3);
  });

  it('antes de la primera etapa es todo océano', () => {
    const p = paintPlanet({}, 'ocean', W * 4, 1);
    expect(near(pixel(p, 90, 20), rgb(MAP.water.deep))).toBeLessThan(6);
  });

  it('la lluvia tiñe la tierra, no el mar, y todavía no hay lagos', () => {
    const p = paintPlanet(planet, 'climate', W * 4, 1);
    const [r = 0, , b = 0] = pixel(p, 128, 64);
    expect(r).toBeLessThan(40);
    expect(b).toBeGreaterThan(80);
    expect(near(pixel(p, 11, 11), rgb(MAP.water.deep))).toBeLessThan(6);
  });

  it('dibuja la frontera entre provincias solo sobre la tierra', () => {
    const province = {
      width: W,
      data: Uint16Array.from({ length: W * H }, (_, i) =>
        isLand(i % W) ? (i % W < 28 ? 1 : 2) : 0,
      ),
    };
    const biome = { width: W, data: new Uint8Array(W * H).fill(1) };
    const p = paintPlanet({ ...planet, biome, province, count: 2 }, 'provinces', W * 4, 1);
    const dark = (x: number, y: number) => pixel(p, x, y).reduce((a, v) => a + v, 0);
    const border = Math.min(...[110, 111, 112, 113].map((x) => dark(x, 20)));
    expect(border).toBeLessThan(dark(90, 20) - 60);
    expect(Math.abs(dark(91, 20) - dark(90, 20))).toBeLessThan(10);
  });
});
