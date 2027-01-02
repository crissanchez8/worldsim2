// Tokens del Design System (P2.4). Los umbrales y los casos de control son propios del test (L-004):
// no se leen de los tokens que se prueban.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pairDistances } from '../political/clash-build';
import { COLOR, type ColorToken, CONTRAST_PAIRS, MIN_CONTRAST } from './color';
import { tokensCss } from './css';
import { BIOME_COLOR, ERA_COLOR, MAP, RAMP } from './map';
import { LAYER, MOTION } from './shape';
import { TYPE } from './type';

/** Luminancia relativa y contraste, según el texto de WCAG 2.2. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Mínimos de WCAG 2.2 AA, escritos acá a propósito. */
const AA = { text: 4.5, large: 3, graphic: 3 } as const;

describe('contraste AA', () => {
  it('la fórmula da los valores de referencia de WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    // #767676 es el gris más claro que pasa AA sobre blanco; #777777 no llega.
    expect(contrast('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.5);
  });

  it('los mínimos publicados en los tokens son los de WCAG 2.2 AA', () => {
    expect(MIN_CONTRAST).toEqual(AA);
  });

  it.each(CONTRAST_PAIRS.map((p) => [`${p.fg} sobre ${p.bg}`, p] as const))('%s', (_, p) => {
    expect(contrast(COLOR[p.fg], COLOR[p.bg])).toBeGreaterThanOrEqual(AA[p.kind]);
  });

  it('ningún color de texto queda sin par documentado', () => {
    const textTokens: ColorToken[] = [
      'ink',
      'inkSecondary',
      'inkMuted',
      'onInk',
      'accent',
      'onAccent',
      'success',
      'warning',
      'error',
      'info',
    ];
    const covered = new Set(CONTRAST_PAIRS.filter((p) => p.kind === 'text').map((p) => p.fg));
    expect(textTokens.filter((t) => !covered.has(t))).toEqual([]);
  });

  it('los rótulos del mapa se leen sobre su halo y sobre el agua', () => {
    expect(contrast(MAP.label.ink, MAP.label.halo)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(MAP.label.water, MAP.water.shallow)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLOR.inkSecondary, ERA_COLOR[ERA_COLOR.length - 1] ?? '')).toBeGreaterThan(
      4.5,
    );
  });
});

describe('rampas de modos de mapa', () => {
  /** Diferencia mínima entre pasos vecinos, en la peor de las 4 visiones (ΔE00). */
  const MIN_STEP = 7;
  const sequential = { quantity: RAMP.quantity, value: RAMP.value };

  it.each(Object.entries(sequential))('%s: más oscura en cada paso', (_, ramp) => {
    const l = ramp.map(luminance);
    for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1] ?? 0);
  });

  it('divergente: se oscurece desde el centro hacia las dos puntas', () => {
    const l = RAMP.diverging.map(luminance);
    const mid = (l.length - 1) / 2;
    for (let i = 1; i <= mid; i++) {
      expect(l[mid - i]).toBeLessThan(l[mid - i + 1] ?? 0);
      expect(l[mid + i]).toBeLessThan(l[mid + i - 1] ?? 0);
    }
  });

  it.each(Object.entries(RAMP))('%s: pasos vecinos distinguibles en las 4 visiones', (_, ramp) => {
    const steps = pairDistances(ramp).filter((d) => d.b === d.a + 1);
    expect(steps).toHaveLength(ramp.length - 1);
    for (const s of steps) expect(s.deltaE, `${s.a}–${s.b} ${s.vision}`).toBeGreaterThan(MIN_STEP);
  });

  it('divergente: el mismo paso de cada lado no se confunde con daltonismo', () => {
    const n = RAMP.diverging.length;
    const mirrored = pairDistances(RAMP.diverging).filter((d) => d.a + d.b === n - 1);
    expect(mirrored).toHaveLength((n - 1) / 2);
    for (const m of mirrored) expect(m.deltaE).toBeGreaterThan(20);
  });

  it('biomas: los 14 se distinguen entre sí en las 4 visiones', () => {
    expect(Object.keys(BIOME_COLOR)).toHaveLength(14);
    const closest = Math.min(...pairDistances(Object.values(BIOME_COLOR)).map((d) => d.deltaE));
    expect(closest).toBeGreaterThan(MIN_STEP);
  });
});

describe('reglas del sistema', () => {
  it('ningún texto por debajo de 12 px, con interlineado suficiente', () => {
    for (const t of Object.values(TYPE)) {
      expect(t.size).toBeGreaterThanOrEqual(12);
      expect(t.line).toBeGreaterThan(t.size);
      expect(t.tracking).toBeGreaterThanOrEqual(-0.04);
    }
    expect(TYPE.reading.size).toBeGreaterThanOrEqual(16);
  });

  it('las capas no se repiten y lo que flota va arriba de lo fijo', () => {
    const z = Object.values(LAYER);
    expect(new Set(z).size).toBe(z.length);
    expect(LAYER.dropdown).toBeGreaterThan(LAYER.bar);
    expect(LAYER.tooltip).toBe(Math.max(...z));
  });

  it('salir es más rápido que entrar', () => {
    expect(MOTION.duration.exit).toBeLessThan(MOTION.duration.enter);
  });
});

describe('tokens.css', () => {
  it('el archivo versionado está al día (si falla: pnpm --filter @ws/ui tokens)', () => {
    expect(readFileSync(new URL('../tokens.css', import.meta.url), 'utf8')).toBe(tokensCss());
  });

  it('nombres únicos y sin valores rotos; con movimiento reducido no hay duraciones', () => {
    const css = tokensCss();
    const [root = '', reduced = ''] = css.split('@media');
    const names = [...root.matchAll(/^ {2}(--[a-z0-9-]+):/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(100);
    expect(new Set(names).size).toBe(names.length);
    expect(css).not.toMatch(/undefined|NaN|\[object/);
    expect([...reduced.matchAll(/--duration-[a-z]+: 0ms;/g)]).toHaveLength(4);
  });
});
