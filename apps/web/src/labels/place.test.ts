import { describe, expect, it } from 'vitest';
import { glyphs, imageMove } from './draw';
import {
  heart,
  largestParts,
  midline,
  Occupied,
  type Point,
  principalAxis,
  slices,
} from './geometry';
import { type FitOptions, LabelSpace, type Measure, type Region } from './place';

/** Medio cuerpo por letra: alcanza para probar la colocación sin canvas. */
const measure: Measure = (_, text, size) => text.length * size * 0.5;
const STEP = 4;
const FIT: FitOptions = { min: 10, max: 30, spread: 0.5, tilt: 1, overflow: 0 };

function region(inside: (x: number, y: number) => boolean, size = 400): Region {
  const points: Point[] = [];
  for (let y = 0; y < size; y += STEP)
    for (let x = 0; x < size; x += STEP) if (inside(x, y)) points.push({ x, y });
  return { points, step: STEP, inside };
}
const space = (visible: (p: Point) => boolean = () => true) => new LabelSpace(measure, visible);

describe('geometría', () => {
  it('encuentra el eje de una franja inclinada y cuán alargada es', () => {
    const band = region((x, y) => Math.abs(y - 100 - x / 2) < 20 && x < 300);
    const { angle, elongation } = principalAxis(band.points);
    expect(angle).toBeCloseTo(Math.atan(0.5), 1);
    expect(elongation).toBeGreaterThan(4);
  });

  it('la línea media sigue una región curva, y un hueco separa dos partes', () => {
    const arc = region(
      (x, y) => Math.abs(y - 100 - (x - 200) ** 2 / 400) < 16 && x > 60 && x < 340,
    );
    const center = { x: 200, y: 100 };
    const line = midline(slices(arc.points, center, 0, STEP), true);
    expect(line?.[2]).toBeCloseTo(1 / 400, 3);
    const split = region((x, y) => x < 40 && (y < 40 || (y > 100 && y < 300)));
    const cut = slices(split.points, { x: 0, y: 0 }, 0, STEP)[0];
    expect(cut?.middle).toBeGreaterThan(150);
  });

  it('un lugar ocupado no se reparte dos veces, ni de un lado a otro de la grilla', () => {
    const taken = new Occupied();
    taken.add([{ x: 47, y: 47 }], 5);
    expect(taken.free([{ x: 50, y: 50 }], 2)).toBe(false);
    expect(taken.free([{ x: 60, y: 60 }], 2)).toBe(true);
  });
});

describe('LabelSpace.along', () => {
  it('usa el cuerpo más grande que entra, adentro de la región', () => {
    const s = space();
    const box = region((x, y) => x > 40 && x < 360 && y > 180 && y < 204);
    expect(s.along('range', 'Montes Aru', box, FIT)).toBe(true);
    const label = s.labels[0];
    expect(label?.size).toBeGreaterThan(18);
    expect(label?.size).toBeLessThanOrEqual(24);
    for (const p of label?.path ?? []) expect(box.inside(p.x, p.y)).toBe(true);
  });

  it('lo que no entra no se pone', () => {
    const s = space();
    const tiny = region((x, y) => x > 100 && x < 130 && y > 100 && y < 130);
    expect(s.along('sea', 'Océano Interminable', tiny, FIT)).toBe(false);
    expect(s.labels).toHaveLength(0);
  });

  it('esquiva lo ocupado y lo que queda fuera de la vista', () => {
    const wide = region((_, y) => y > 100 && y < 140);
    const free = space((p) => p.x > 200);
    expect(free.along('sea', 'Mar Aru', wide, FIT)).toBe(true);
    for (const p of free.labels[0]?.path ?? []) expect(p.x).toBeGreaterThan(200);
    // Otro rótulo entra solo donde no pisa al primero.
    free.along('sea', 'Mar Ona', wide, FIT);
    const [first, second] = free.labels;
    for (const a of first?.path ?? [])
      for (const b of second?.path ?? [])
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(10);
    // Y si no queda lugar, no se pone.
    for (let i = 0; i < 20; i++) free.along('sea', `Mar ${i}`, wide, FIT);
    const full = free.labels.length;
    expect(free.along('sea', 'Mar Ultimo', wide, FIT)).toBe(false);
    expect(free.labels).toHaveLength(full);
  });

  it('los estados van en mayúsculas', () => {
    const s = space();
    s.along(
      'polity',
      'Tamure',
      region((_, y) => y > 100 && y < 200),
      FIT,
    );
    expect(s.labels[0]?.text).toBe('TAMURE');
  });
});

describe('glyphs', () => {
  it('reparte las letras en orden y centradas en la curva', () => {
    const path = [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
    ];
    const placed = glyphs({ kind: 'sea', text: 'Aru', size: 10, tracking: 0, path }, measure);
    expect(placed.map((g) => g.char)).toEqual(['A', 'r', 'u']);
    expect(placed.map((g) => g.x)).toEqual([45, 50, 55]);
  });
});

describe('LabelSpace.beside y tryAdd', () => {
  const at: Point = { x: 200, y: 200 };

  it('va a la derecha del símbolo; si no hay lugar, a la izquierda, arriba o abajo', () => {
    const free = space();
    free.reserve(at, 15);
    expect(free.beside('city', 'Aru', at, 12, 8)).toBe(true);
    expect(free.labels[0]?.path[0]).toEqual({ x: 208, y: 200 });
    const blocked = space();
    blocked.reserve(at, 15);
    blocked.reserve({ x: 220, y: 200 }, 5);
    expect(blocked.beside('city', 'Aru', at, 12, 8)).toBe(true);
    expect(blocked.labels[0]?.path.at(-1)?.x).toBeCloseTo(192);
    expect(blocked.beside('city', 'Otra', at, 12, 8)).toBe(true);
    expect(blocked.labels[1]?.path[0]?.y).not.toBe(200);
  });

  it('sin lugar en ningún lado, no se pone', () => {
    const s = space((p) => Math.abs(p.x - 200) < 10);
    expect(s.beside('city', 'Un nombre largo', at, 12, 8)).toBe(false);
    expect(s.labels).toHaveLength(0);
  });

  it('un rótulo que se conserva tiene que seguir adentro de su región', () => {
    const path = [0, 1, 2, 3, 4].map((i) => ({ x: 100 + i * 20, y: 100 }));
    const label = { kind: 'polity', text: 'ARU', size: 12, tracking: 0, path } as const;
    const until = (limit: number) => region((x) => x < limit);
    expect(space().tryAdd(label, { region: until(300) })).toBe(true);
    expect(space().tryAdd(label, { region: until(150) })).toBe(false);
    expect(space().tryAdd(label, { region: until(170), overflow: 0.3 })).toBe(true);
  });
});

describe('partes de una región', () => {
  // 6 columnas: la clave 1 tiene dos partes (3 y 2 celdas) y la clave 2, una en la otra punta.
  const keys = [1, 1, 0, 0, 2, 2, 1, 0, 0, 1, 1, 0];

  it('se queda con la parte más grande de cada clave, sin saltar de un costado al otro', () => {
    const parts = largestParts(keys, 6);
    expect([...(parts.get(1) ?? [])].sort((a, b) => a - b)).toEqual([0, 1, 6]);
    expect(parts.get(2)).toEqual([4, 5]);
    expect(parts.has(0)).toBe(false);
    expect(largestParts([0, 0, 3, 3, 0, 0], 3).get(3)).toHaveLength(1);
  });

  it('el centro es el lugar más lejos de los bordes', () => {
    // Un brazo angosto de 8 × 1 pegado a un cuadrado de 5 × 5: el centro está en el cuadrado, hacia el brazo.
    const cols = 13;
    const part: number[] = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) part.push(y * cols + x);
    for (let x = 5; x < 13; x++) part.push(2 * cols + x);
    expect([2 * cols + 2, 2 * cols + 3]).toContain(heart(part, cols));
    expect(heart([7], cols)).toBe(7);
  });
});

describe('mover un rótulo ya dibujado', () => {
  const label = (path: readonly Point[]) =>
    ({ kind: 'sea', text: 'Aru', size: 12, tracking: 0, path }) as const;
  const from = label([
    { x: 10, y: 20 },
    { x: 60, y: 30 },
    { x: 110, y: 20 },
  ]);

  it('quieto no lo toca: se ve tan nítido como se trazó', () => {
    const m = imageMove(from, from);
    expect([m.a, m.b, m.x, m.y].map((v) => Math.abs(v))).toEqual([1, 0, 0, 0]);
  });

  it('lleva las puntas a donde están ahora, con giro y escala', () => {
    const to = label([
      { x: 200, y: 50 },
      { x: 190, y: 150 },
      { x: 200, y: 250 },
    ]);
    const { a, b, x, y } = imageMove(from, to);
    for (const [i, p] of from.path.entries()) {
      if (i === 1) continue;
      expect(a * p.x - b * p.y + x).toBeCloseTo(to.path[i]?.x ?? 0, 6);
      expect(b * p.x + a * p.y + y).toBeCloseTo(to.path[i]?.y ?? 0, 6);
    }
    expect(Math.hypot(a, b)).toBeCloseTo(2, 6);
  });
});
