// Colocación de rótulos (D79, D102): cada nombre sigue la forma de su región, con el tamaño más
// grande que entra. El que no entra no se dibuja. No sabe de mapas ni de canvas: recibe puntos en px,
// una función que dice si un punto sigue adentro y otra que mide el texto.
import { MAP_LABEL } from '@ws/ui/tokens';
import { midline, Occupied, type Parabola, type Point, principalAxis, slices } from './geometry';

export type LabelKind = keyof typeof MAP_LABEL;

/** Ancho del texto (px) con ese tamaño, sin contar el espaciado entre letras. */
export type Measure = (kind: LabelKind, text: string, size: number) => number;

export interface PlacedLabel {
  readonly kind: LabelKind;
  readonly text: string;
  /** Cuerpo (px). */
  readonly size: number;
  /** Espacio agregado entre letras (em). */
  readonly tracking: number;
  /** Curva que sigue el texto, centrado en ella. */
  readonly path: readonly Point[];
}

export interface Region {
  /** Muestra regular de la región, cada `step` px. */
  readonly points: readonly Point[];
  readonly step: number;
  readonly inside: (x: number, y: number) => boolean;
}

export interface FitOptions {
  /** Cuerpo mínimo y máximo (px). */
  readonly min: number;
  readonly max: number;
  /** Cuánto se puede separar el texto para ocupar la región (em por letra). */
  readonly spread: number;
  /** Inclinación máxima del eje (rad). */
  readonly tilt: number;
  /** Parte del rótulo que puede salirse de la región (fraction). */
  readonly overflow: number;
}

/** Pendiente máxima de la curva respecto del eje (ratio): más que eso, las letras se tumban. */
const MAX_SLOPE = 0.9;
/** Una región menos alargada que esto no tiene un eje claro: el rótulo va derecho (ratio). */
const CLEAR_AXIS = 1.25;
/** Lugares que se prueban a lo largo del eje y pasos para estirar el texto (count). */
const SLIDES = 8;
const STRETCHES = 6;
/** Parte del eje que puede ocupar un texto estirado (fraction). */
const MAX_SPAN = 0.72;
/** Radio que reserva cada punto del rótulo, en cuerpos. */
const CLEARANCE = 0.52;

/** El texto como se escribe: los estados van en mayúsculas. */
export const shownText = (kind: LabelKind, text: string) =>
  MAP_LABEL[kind].uppercase ? text.toLocaleUpperCase() : text;

/** Dónde se mira el alto del texto, en cada punto de la curva (cuerpos). */
const ACROSS = [-0.5, 0, 0.5] as const;

/** El texto entero (su alto incluido) queda en la región, salvo una parte `overflow` y `tips` puntas. */
function stays(
  path: readonly Point[],
  size: number,
  region: Region,
  overflow: number,
  tips = 0,
): boolean {
  const allowed = Math.floor(path.length * ACROSS.length * overflow) + tips * ACROSS.length;
  let out = 0;
  for (const [i, p] of path.entries()) {
    const a = path[i - 1] ?? p;
    const b = path[i + 1] ?? p;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    for (const across of ACROSS) {
      const half = across * size;
      const x = p.x - ((b.y - a.y) / length) * half;
      const y = p.y + ((b.x - a.x) / length) * half;
      if (!region.inside(x, y) && ++out > allowed) return false;
    }
  }
  return true;
}

export interface PlacedRules {
  /** Tiene que quedar adentro, salvo una parte `overflow` (fraction). */
  readonly region?: Region;
  readonly overflow?: number;
  /** Además, cuántas puntas del texto pueden asomar (count). */
  readonly tips?: number;
  /** El símbolo al que acompaña: no cuenta como ocupado. */
  readonly own?: Point;
  /** Parte del aire que pide alrededor (fraction). */
  readonly air?: number;
}

export class LabelSpace {
  readonly labels: PlacedLabel[] = [];
  private readonly occupied = new Occupied();
  private readonly measure: Measure;
  private readonly visible: (p: Point) => boolean;

  constructor(measure: Measure, visible: (p: Point) => boolean) {
    this.measure = measure;
    this.visible = visible;
  }

  /** Reserva un lugar sin rótulo (un símbolo). */
  reserve(point: Point, radius: number): void {
    this.occupied.add([point], radius);
  }

  /** Pone `text` a lo largo de la región, si entra. */
  along(kind: LabelKind, text: string, region: Region, fit: FitOptions): boolean {
    if (region.points.length === 0) return false;
    const shown = shownText(kind, text);
    const { center, angle, elongation } = principalAxis(region.points);
    const angles =
      elongation > CLEAR_AXIS && Math.abs(angle) <= fit.tilt ? [angle, angle / 2, 0] : [0];
    let best: (PlacedLabel & { readonly score: number }) | null = null;
    for (const a of angles) {
      const cuts = slices(region.points, center, a, region.step);
      for (const curved of [true, false]) {
        const line = midline(cuts, curved);
        const first = cuts[0];
        const last = cuts.at(-1);
        if (!line || !first || !last) continue;
        const found = this.fitLine(kind, shown, region, fit, {
          line,
          center,
          angle: a,
          from: first.s,
          to: last.s,
          least: best?.size ?? fit.min,
        });
        // Entre dos iguales gana la que sigue la forma de la región.
        if (found && (!best || found.score + (curved ? 0.3 : 0) > best.score)) best = found;
      }
    }
    if (!best) return false;
    const { score: _, ...label } = best;
    this.add(label);
    return true;
  }

  /** Pone `text` al lado de un símbolo ya reservado: a la derecha, a la izquierda, arriba o abajo. */
  beside(kind: LabelKind, text: string, at: Point, size: number, gap: number): boolean {
    const shown = shownText(kind, text);
    const { tracking } = MAP_LABEL[kind];
    const width = this.measure(kind, shown, size) + tracking * size * (shown.length - 1);
    const steps = Math.max(1, Math.ceil(width / (size * 0.8)));
    const spots: readonly (readonly [left: number, down: number])[] = [
      [gap, 0],
      [-gap - width, 0],
      [-width / 2, -size * 1.05],
      [-width / 2, size * 1.1],
    ];
    for (const [left, down] of spots) {
      const path = Array.from({ length: steps + 1 }, (_, i) => ({
        x: at.x + left + (width * i) / steps,
        y: at.y + down,
      }));
      if (!this.room(path, size, at)) continue;
      this.add({ kind, text: shown, size, tracking, path });
      return true;
    }
    return false;
  }

  /** Una curva con ese cuerpo queda a la vista y no toca nada. `air`: parte del aire que pide. */
  room(path: readonly Point[], size: number, own?: Point, air = 1): boolean {
    return path.every(this.visible) && this.occupied.free(path, size * CLEARANCE * air, own);
  }

  /** Agrega un rótulo ya ubicado, si entra donde está. */
  tryAdd(label: PlacedLabel, rules: PlacedRules = {}): boolean {
    const { path, size } = label;
    const { region, overflow = 0, tips = 0, own, air } = rules;
    if (!this.room(path, size, own, air)) return false;
    if (region && !stays(path, size, region, overflow, tips)) return false;
    this.add(label);
    return true;
  }

  private add(label: PlacedLabel): void {
    this.occupied.add(label.path, label.size * CLEARANCE);
    this.labels.push(label);
  }

  private fitLine(
    kind: LabelKind,
    text: string,
    region: Region,
    fit: FitOptions,
    axis: {
      readonly line: Parabola;
      readonly center: Point;
      readonly angle: number;
      readonly from: number;
      readonly to: number;
      readonly least: number;
    },
  ): (PlacedLabel & { readonly score: number }) | null {
    const [a, b, c] = axis.line;
    const slope = (s: number) => b + 2 * c * s;
    if (Math.max(Math.abs(slope(axis.from)), Math.abs(slope(axis.to))) > MAX_SLOPE) return null;
    const cos = Math.cos(axis.angle);
    const sin = Math.sin(axis.angle);
    const span = axis.to - axis.from;
    const middle = (axis.from + axis.to) / 2;
    const { tracking } = MAP_LABEL[kind];
    const gaps = Math.max(1, text.length - 1);

    const fits = (at: number, width: number, size: number): Point[] | null => {
      const steps = Math.max(4, Math.ceil(width / (size * 0.6)));
      const path: Point[] = [];
      for (let i = 0; i <= steps; i++) {
        const s = at - width / 2 + (width * i) / steps;
        const q = a + b * s + c * s * s;
        path.push({
          x: axis.center.x + s * cos - q * sin,
          y: axis.center.y + s * sin + q * cos,
        });
      }
      if (!this.room(path, size)) return null;
      return stays(path, size, region, fit.overflow) ? path : null;
    };

    for (let size = fit.max; size >= axis.least; size--) {
      const need = this.measure(kind, text, size) + tracking * size * (text.length - 1);
      if (need > span) continue;
      for (let j = 0; j <= SLIDES; j++) {
        // Del centro hacia las puntas, de a uno por lado.
        const at =
          middle + (((j % 2 ? 1 : -1) * Math.ceil(j / 2)) / SLIDES) * Math.max(0, span - need);
        let path = fits(at, need, size);
        if (!path) continue;
        let width = need;
        const widest = Math.min(span * MAX_SPAN, need + fit.spread * size * gaps);
        for (let t = 1; t <= STRETCHES && widest > need; t++) {
          const wider = need + ((widest - need) * t) / STRETCHES;
          const stretched = fits(at, wider, size);
          if (!stretched) break;
          path = stretched;
          width = wider;
        }
        return {
          kind,
          text,
          size,
          tracking: tracking + (width - need) / size / gaps,
          path,
          score: size - Math.abs(at - middle) / Math.max(1, span),
        };
      }
    }
    return null;
  }
}
