// Geometría de los rótulos (funciones puras): dónde va el eje de una región, qué curva lo sigue y qué
// lugares ya están ocupados. Todo en px de la vista, o del mapa a una escala dada.

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Eje principal de una nube de puntos: centro, ángulo (rad) y cuánto más larga es que ancha (ratio). */
export function principalAxis(points: readonly Point[]): {
  readonly center: Point;
  readonly angle: number;
  readonly elongation: number;
} {
  const n = Math.max(1, points.length);
  let [mx, my] = [0, 0];
  for (const p of points) {
    mx += p.x / n;
    my += p.y / n;
  }
  let [xx, yy, xy] = [0, 0, 0];
  for (const p of points) {
    xx += (p.x - mx) ** 2 / n;
    yy += (p.y - my) ** 2 / n;
    xy += ((p.x - mx) * (p.y - my)) / n;
  }
  const mean = (xx + yy) / 2;
  const spread = Math.hypot((xx - yy) / 2, xy);
  return {
    center: { x: mx, y: my },
    angle: Math.atan2(2 * xy, xx - yy) / 2,
    elongation: Math.sqrt((mean + spread) / Math.max(1e-6, mean - spread)),
  };
}

/** Un corte de la región, perpendicular al eje: posición sobre el eje, centro y ancho del tramo mayor. */
export interface Slice {
  readonly s: number;
  readonly middle: number;
  readonly width: number;
}

/** Corta la región en franjas de `step` × 3 y se queda con el tramo continuo más ancho de cada una. */
export function slices(
  points: readonly Point[],
  center: Point,
  angle: number,
  step: number,
): Slice[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const stripe = step * 3;
  const bins = new Map<number, number[]>();
  for (const p of points) {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const key = Math.round((dx * cos + dy * sin) / stripe);
    const q = dy * cos - dx * sin;
    const bin = bins.get(key);
    if (bin) bin.push(q);
    else bins.set(key, [q]);
  }
  const out: Slice[] = [];
  for (const [key, qs] of bins) {
    qs.sort((a, b) => a - b);
    let from = qs[0] ?? 0;
    let [width, middle] = [-1, 0];
    qs.forEach((q, i) => {
      const next = qs[i + 1];
      // Un hueco de más de dos pasos es otra parte de la región (una bahía, otra isla).
      if (next !== undefined && next - q <= step * 2.2) return;
      if (q - from > width) {
        width = q - from;
        middle = (from + q) / 2;
      }
      from = next ?? q;
    });
    out.push({ s: key * stripe, middle, width: width + step });
  }
  return out.sort((a, b) => a.s - b.s);
}

/** Curva q = a + b·s + c·s² sobre el eje. */
export type Parabola = readonly [a: number, b: number, c: number];

const determinant = (m: readonly number[]): number => {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = m;
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
};

/**
 * Línea media de la región: la parábola (o la recta pareja al eje) que mejor sigue el centro de los
 * cortes. Los anchos pesan más: el rótulo busca la parte grande.
 */
export function midline(cuts: readonly Slice[], curved: boolean): Parabola | null {
  const weight = (c: Slice) => c.width * c.width;
  if (!curved) {
    let [sum, total] = [0, 0];
    for (const c of cuts) {
      sum += weight(c) * c.middle;
      total += weight(c);
    }
    return total > 0 ? [sum / total, 0, 0] : null;
  }
  if (cuts.length < 5) return null;
  // Se resuelve con s entre −1 y 1, para que la cuenta no pierda precisión.
  const scale = Math.max(...cuts.map((c) => Math.abs(c.s)), 1e-6);
  const m = [0, 0, 0, 0, 0];
  const v = [0, 0, 0];
  for (const c of cuts) {
    let power = weight(c);
    for (let i = 0; i < 5; i++) {
      m[i] = (m[i] ?? 0) + power;
      if (i < 3) v[i] = (v[i] ?? 0) + power * c.middle;
      power *= c.s / scale;
    }
  }
  const [m0 = 0, m1 = 0, m2 = 0, m3 = 0, m4 = 0] = m;
  const matrix = [m0, m1, m2, m1, m2, m3, m2, m3, m4];
  const d = determinant(matrix);
  if (Math.abs(d) < 1e-9 * m0 * m0 * m0) return null;
  const solve = (column: number) =>
    determinant(matrix.map((x, i) => (i % 3 === column ? (v[(i - column) / 3] ?? 0) : x))) / d;
  return [solve(0), solve(1) / scale, solve(2) / (scale * scale)];
}

interface Disc extends Point {
  readonly r: number;
}

/** Lugares ocupados por rótulos y símbolos, en una grilla para no comparar contra todos. */
export class Occupied {
  private static readonly cell = 48;
  private readonly cells = new Map<string, Disc[]>();

  add(points: readonly Point[], r: number): void {
    for (const p of points) {
      const disc = { x: p.x, y: p.y, r };
      this.visit(p, r, (key) => {
        const list = this.cells.get(key);
        if (list) list.push(disc);
        else this.cells.set(key, [disc]);
        return true;
      });
    }
  }

  /** Ninguno de los puntos, con radio `r`, toca algo ocupado. */
  free(points: readonly Point[], r: number): boolean {
    return points.every((p) =>
      this.visit(p, r, (key) =>
        (this.cells.get(key) ?? []).every((d) => Math.hypot(d.x - p.x, d.y - p.y) >= d.r + r),
      ),
    );
  }

  /** Recorre las celdas que toca un disco; corta si `each` da falso. */
  private visit(p: Point, r: number, each: (key: string) => boolean): boolean {
    const size = Occupied.cell;
    for (let y = Math.floor((p.y - r) / size); y <= Math.floor((p.y + r) / size); y++) {
      for (let x = Math.floor((p.x - r) / size); x <= Math.floor((p.x + r) / size); x++) {
        if (!each(`${x},${y}`)) return false;
      }
    }
    return true;
  }
}
