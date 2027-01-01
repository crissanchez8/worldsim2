import { describe, expect, it } from 'vitest';
import { glyphs } from './draw';
import { midline, Occupied, type Point, principalAxis, slices } from './geometry';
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
