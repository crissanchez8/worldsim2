// Lógica pura de los componentes (P2.5–P2.6).
import { describe, expect, it } from 'vitest';
import { moveCursor, sampleIndices, stack } from './charts/chart-model';
import { breakdownSteps } from './components/breakdown-model';
import { fraction, yearAt, yearForKey } from './components/timeline-model';
import { EMBLEM_DARK, EMBLEM_LIGHT, EMBLEM_PATTERNS, emblemDesign } from './emblem';

describe('porqué: tramos', () => {
  it('cada tramo es el cambio que produjo el término, y encadenan', () => {
    const g = breakdownSteps(25, [
      { op: 'add', amount: 25 },
      { op: 'mul', amount: 2 },
    ]);
    expect(g.value).toBe(100);
    expect(g.base).toBeCloseTo(0.25);
    expect(g.steps).toEqual([
      { from: 0.25, to: 0.5, down: false },
      { from: 0.5, to: 1, down: false },
    ]);
  });

  it('un término que baja se marca, y la escala llega hasta el máximo recorrido', () => {
    const g = breakdownSteps(100, [{ op: 'mul', amount: 0.6 }]);
    expect(g.value).toBeCloseTo(60);
    expect(g.steps[0]).toMatchObject({ to: 1, down: true });
    expect(g.steps[0]?.from).toBeCloseTo(0.6);
  });

  it('topes, valores negativos y base 0 no rompen la escala', () => {
    expect(breakdownSteps(10, [{ op: 'min', amount: 4 }]).value).toBe(4);
    expect(breakdownSteps(10, [{ op: 'max', amount: 12 }]).value).toBe(12);
    const negative = breakdownSteps(5, [{ op: 'add', amount: -10 }]);
    expect(negative.steps[0]).toEqual({ from: 0, to: 1, down: true });
    expect(breakdownSteps(0, [{ op: 'mul', amount: 3 }]).steps[0]).toEqual({
      from: 0,
      to: 0,
      down: false,
    });
  });
});

describe('línea de tiempo', () => {
  it('el puntero no pasa de lo simulado ni se sale', () => {
    expect(yearAt(500, 1000, 13900, 13900)).toBe(6950);
    expect(yearAt(900, 1000, 13900, 8000)).toBe(8000);
    expect(yearAt(-20, 1000, 13900, 8000)).toBe(0);
    expect(yearAt(5, 0, 13900, 8000)).toBe(0);
    expect(fraction(20000, 13900)).toBe(1);
  });

  it('teclado: flechas de a 100, con mayúsculas de a 1000, extremos y nada más', () => {
    expect(yearForKey('ArrowRight', false, 1000, 9000)).toBe(1100);
    expect(yearForKey('ArrowLeft', true, 1500, 9000)).toBe(500);
    expect(yearForKey('ArrowLeft', false, 40, 9000)).toBe(0);
    expect(yearForKey('PageUp', false, 8500, 9000)).toBe(9000);
    expect(yearForKey('End', false, 10, 9000)).toBe(9000);
    expect(yearForKey('a', false, 10, 9000)).toBeNull();
  });
});

describe('gráficos', () => {
  it('apila sin tocar los datos', () => {
    const a = [1, 2];
    expect(stack([a, [3, 4], [5, 6]])).toEqual([
      [1, 2],
      [4, 6],
      [9, 12],
    ]);
    expect(a).toEqual([1, 2]);
  });

  it('la tabla muestra siempre la primera y la última fila', () => {
    expect(sampleIndices(3, 24)).toEqual([0, 1, 2]);
    const s = sampleIndices(13900, 24);
    expect(s).toHaveLength(24);
    expect([s[0], s[23]]).toEqual([0, 13899]);
  });

  it('el cursor arranca en el último dato y no se sale', () => {
    expect(moveCursor('ArrowLeft', null, 101)).toBe(98);
    expect(moveCursor('ArrowRight', 100, 101)).toBe(100);
    expect(moveCursor('Home', 50, 101)).toBe(0);
    expect(moveCursor('x', 50, 101)).toBeNull();
  });
});

describe('emblema', () => {
  const SEEDS = Array.from({ length: 2000 }, (_, i) => i);

  it('determinista: valores de referencia fijos', () => {
    expect(emblemDesign(104)).toEqual(emblemDesign(104));
    expect([1, 104, 4294967295].map((s) => emblemDesign(s))).toMatchSnapshot();
  });

  it('siempre un tono oscuro contra uno claro, y el acento no repite el campo', () => {
    const dark = new Set<string>(EMBLEM_DARK);
    const light = new Set<string>(EMBLEM_LIGHT);
    for (const s of SEEDS) {
      const d = emblemDesign(s);
      expect(dark.has(d.field)).toBe(light.has(d.charge));
      expect(dark.has(d.accent)).toBe(dark.has(d.field));
      expect(d.accent).not.toBe(d.field);
    }
  });

  it('usa todos los diseños y da variedad', () => {
    const designs = SEEDS.map((s) => emblemDesign(s));
    expect(new Set(designs.map((d) => d.pattern)).size).toBe(EMBLEM_PATTERNS.length);
    expect(new Set(designs.map((d) => JSON.stringify(d))).size).toBeGreaterThan(500);
  });
});
