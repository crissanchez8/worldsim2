// Origen de la roca (P3.7): de acá salen los suelos nuevos y los yacimientos.
import { MapTypes } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { PLANET } from './config';
import { buildTectonics, type Tectonics } from './tectonics';

vi.setConfig({ testTimeout: 60_000 }); // L-017

const g = { width: 512, height: 256 };
const cellKm = PLANET.circumferenceKm / g.width;
const SEEDS = [1, 2, 3];
const built = new Map<number, Tectonics>();
const tectonics = (seed: number) => {
  let t = built.get(seed);
  if (!t) {
    t = buildTectonics(seed, g, cellKm, MapTypes.byKey('continents'), 0.3);
    built.set(seed, t);
  }
  return t;
};
/** Media de `f` pesada por `w`. */
const weighted = (f: ArrayLike<number>, w: (i: number) => number) => {
  let [sum, total] = [0, 0];
  for (let i = 0; i < f.length; i++) {
    sum += (f[i] ?? 0) * w(i);
    total += w(i);
  }
  return sum / total;
};
const each = (check: (t: Tectonics) => void) => {
  for (const seed of SEEDS) check(tectonics(seed));
};

describe('origen de la roca', () => {
  it('todo está entre 0 y 1, y hay de todo en cada mundo', () => {
    each((t) => {
      for (const f of [t.orogen, t.oldOrogen, t.basin, t.volcanism]) {
        let [least, most] = [1, 0];
        for (const v of f) {
          least = Math.min(least, v);
          most = Math.max(most, v);
        }
        expect(least).toBeGreaterThanOrEqual(0);
        expect(most).toBeLessThanOrEqual(1);
        expect(most).toBeGreaterThan(0.8);
      }
    });
  });
  it('la cordillera joven es la que se está levantando', () => {
    each((t) => {
      const high = weighted(t.uplift, (i) => ((t.orogen[i] ?? 0) > 0.6 ? 1 : 0));
      const calm = weighted(t.uplift, (i) => ((t.orogen[i] ?? 0) < 0.05 ? 1 : 0));
      expect(high).toBeGreaterThan(5 * calm);
    });
  });
  it('la cuenca está al pie de la cordillera, no encima', () => {
    each((t) => {
      const mountain = (i: number) => Math.max(t.orogen[i] ?? 0, t.oldOrogen[i] ?? 0);
      const reach = Math.round(400 / cellKm);
      // Celdas llanas con una cordillera a 400 km al este o al oeste.
      const foot = (i: number) => {
        const [x, y] = [i % g.width, Math.floor(i / g.width)];
        const near = (dx: number) => mountain(y * g.width + ((x + dx + g.width) % g.width)) > 0.7;
        return mountain(i) < 0.1 && (near(reach) || near(-reach)) ? 1 : 0;
      };
      const far = (i: number) => (mountain(i) < 0.1 && foot(i) === 0 ? 1 : 0);
      const top = (i: number) => (mountain(i) > 0.7 ? 1 : 0);
      expect(weighted(t.basin, foot)).toBeGreaterThan(1.5 * weighted(t.basin, far));
      expect(weighted(t.basin, foot)).toBeGreaterThan(3 * weighted(t.basin, top));
    });
  });
  it('los volcanes van sobre su cordillera, aunque la cordillera se doble', () => {
    // Entre las celdas a la misma distancia del borde, las volcánicas son las más levantadas.
    each((t) => {
      const near = (i: number) => {
        const v = t.volcanism[i] ?? 0;
        return v > 0.02 && v < 0.98 ? 1 : 0;
      };
      const mv = weighted(t.volcanism, near);
      const mo = weighted(t.orogen, near);
      let [cov, vv, oo] = [0, 0, 0];
      for (let i = 0; i < t.volcanism.length; i++) {
        if (near(i) === 0) continue;
        const [a, b] = [(t.volcanism[i] ?? 0) - mv, (t.orogen[i] ?? 0) - mo];
        cov += a * b;
        vv += a * a;
        oo += b * b;
      }
      expect(cov / Math.sqrt(vv * oo)).toBeGreaterThan(0.65);
    });
  });
  it('hay volcanes lejos de los bordes: los puntos calientes', () => {
    each((t) => {
      let far = 0;
      for (let i = 0; i < t.volcanism.length; i++) {
        if ((t.volcanism[i] ?? 0) > 0.5 && (t.fields.boundaryKm[i] ?? 0) > 1200) far++;
      }
      expect(far).toBeGreaterThan(0);
    });
  });
});
