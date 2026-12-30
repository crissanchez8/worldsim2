// Chequeo de la paleta de `ws health` sobre un mundo de grilla con dueños sintéticos (los de grilla
// no forman polities solos): sin choques ni diferencias al rebobinar con la paleta del Design System, y el
// verificador SÍ cuenta choques cuando la paleta no alcanza (L-004).
import { POLITICAL_PALETTE } from '@ws/ui/political';
import { createGridWorld } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { PaletteCheck, paletteErrors, paletteMarkdown, summarizePalette } from './palette';

const world = createGridWorld({ seed: 2, width: 16, height: 8 });
const n = world.provinces.count;

/** Corre `years` años de dueños sintéticos (columna 0-based, como el estado) por el chequeo. */
function run(check: PaletteCheck, years: number) {
  let s = 12345;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x1_0000_0000;
  };
  const column = new Uint32Array(n);
  let next = 1;
  for (let k = 1; k <= years; k++) {
    if (rand() < 0.1) {
      const p = Math.floor(rand() * n);
      if (column[p] === 0) column[p] = next++;
    }
    for (let i = 0; i < 4; i++) {
      const p = 1 + Math.floor(rand() * n);
      const o = column[p - 1] ?? 0;
      if (o === 0) continue;
      const start = world.graph.offsets[p] ?? 0;
      const degree = (world.graph.offsets[p + 1] ?? 0) - start;
      const q = world.graph.neighbors[start + Math.floor(rand() * degree)] ?? p;
      column[q - 1] = o;
    }
    check.step(column);
  }
  return next - 1;
}

describe('ws health · paleta política', () => {
  it('con la paleta del Design System: 0 choques, rebobinar = adelante, cambios contados', () => {
    const check = new PaletteCheck(world, (id) => Math.imul(id, 2654435761) >>> 0, 50);
    const created = run(check, 600);
    const r = check.result();
    expect(r.slots).toBe(POLITICAL_PALETTE.colors.length);
    expect(r.polities).toBe(created);
    expect(r.clashPairYears).toBe(0);
    expect(r.rewindMismatches).toBe(0);
    expect(r.histogram.reduce((a, b) => a + b, 0)).toBe(r.polities);
    expect(r.maxNeighbors).toBeGreaterThan(1);
    expect(r.fingerprint).toMatch(/^[0-9a-f]{8}$/);
    expect(paletteErrors(r)).toEqual([]);
  });

  it('el verificador cuenta los choques cuando la paleta no alcanza', () => {
    // K = 2 y los dos colores chocan: toda frontera entre polities distintas es un choque.
    const check = new PaletteCheck(world, () => 0, 50, {
      colors: ['#000000', '#ffffff'],
      over: { land: '#ffffff', opacity: 1 },
      thresholdDeltaE2000: 10,
      clashPairs: [[0, 1]],
    });
    run(check, 600);
    const r = check.result();
    expect(r.clashPairYears).toBeGreaterThan(0);
    expect(r.clashYears).toBeGreaterThan(0);
    expect(paletteErrors(r)[0]).toMatch(/pares vecinos en choque/);
  });

  it('resumen y reporte: fracción que nunca cambia, peor seed y marca de choques', () => {
    const base = new PaletteCheck(world, (id) => id, 50);
    run(base, 300);
    const a = base.result();
    const b = { ...a, polities: 10, changed: 5, clashPairYears: 3, clashYears: 1 };
    const s = summarizePalette([a, b]);
    expect(s.polities).toBe(a.polities + 10);
    expect(s.neverChanged).toBeCloseTo(1 - (a.changed + 5) / (a.polities + 10), 9);
    expect(s.neverChangedMin).toBeCloseTo(0.5, 9);
    expect([s.clashPairYears, s.seedsWithClashes]).toEqual([3, 1]);
    const md = paletteMarkdown(s, [
      { seed: 1, palette: a },
      { seed: 2, palette: b },
    ]).join('\n');
    expect(md).toContain('## Paleta política (P2.4, D63)');
    expect(md).toContain('❌ 3 pares vecinos en choque');
    expect(md).toContain('| 2 | 10 | 50.0 % |');
    const ok = paletteMarkdown(summarizePalette([a]), [{ seed: 1, palette: a }]).join('\n');
    expect(ok).toContain('✅ ningún par de polities vecinas');
  });
});
