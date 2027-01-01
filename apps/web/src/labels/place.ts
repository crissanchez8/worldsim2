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

const shownText = (kind: LabelKind, text: string) =>
  MAP_LABEL[kind].uppercase ? text.toLocaleUpperCase() : text;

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

  /** Agrega un rótulo ya ubicado, si su lugar está libre y a la vista. */
  tryAdd(label: PlacedLabel): boolean {
    const r = label.size * CLEARANCE;
    if (!label.path.every(this.visible) || !this.occupied.free(label.path, r)) return false;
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
      if (!path.every(this.visible) || !this.occupied.free(path, size * CLEARANCE)) return null;
      const allowed = Math.floor(path.length * 3 * fit.overflow);
      let out = 0;
      for (const [i, p] of path.entries()) {
        const s = at - width / 2 + (width * i) / steps;
        const tilt = Math.atan(slope(s)) + axis.angle;
        for (const half of [-0.5, 0, 0.5]) {
          const x = p.x - Math.sin(tilt) * half * size;
          const y = p.y + Math.cos(tilt) * half * size;
          if (!region.inside(x, y) && ++out > allowed) return null;
        }
      }
      return path;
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
