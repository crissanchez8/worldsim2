// Dibuja rótulos en un canvas 2D (D79) con los estilos de `MAP_LABEL`: primero todos los halos y
// después las letras, una por una sobre su curva.
import { FONT, MAP, MAP_LABEL } from '@ws/ui/tokens';
import type { Point } from './geometry';
import type { LabelKind, Measure, PlacedLabel } from './place';

/** Ancho del halo (px): los rótulos grandes llevan un poco más. */
const HALO = { large: 4, small: 3, from: 15, opacity: 0.8 } as const;
/** El agua se rotula en azul; el resto, en tinta. */
const WATER: ReadonlySet<LabelKind> = new Set<LabelKind>(['sea', 'river']);

const ORIGIN: Point = { x: 0, y: 0 };

export function fontOf(kind: LabelKind, size: number): string {
  const { italic, weight, family } = MAP_LABEL[kind];
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT[family]}`;
}

/** Baja las fuentes de los rótulos: un canvas no las pide solo. */
export async function loadLabelFonts(kinds: readonly LabelKind[]): Promise<void> {
  await Promise.all(kinds.map((kind) => document.fonts.load(fontOf(kind, 16), 'Aáñ')));
}

/** Mide con el canvas; recuerda cada ancho, que es proporcional al cuerpo. */
export function createMeasure(ctx: CanvasRenderingContext2D): Measure {
  const unit = 100;
  const widths = new Map<string, number>();
  return (kind, text, size) => {
    const key = `${kind}:${text}`;
    let width = widths.get(key);
    if (width === undefined) {
      ctx.font = fontOf(kind, unit);
      width = ctx.measureText(text).width / unit;
      widths.set(key, width);
    }
    return width * size;
  };
}

export interface Glyph {
  readonly char: string;
  /** Centro de la letra y giro (rad). */
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly width: number;
}

/** Ubica cada letra sobre la curva, con el texto centrado en ella. */
export function glyphs(label: PlacedLabel, measure: Measure): Glyph[] {
  const { kind, text, size, tracking, path } = label;
  const length = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] ?? ORIGIN;
    const b = path[i] ?? ORIGIN;
    length.push((length[i - 1] ?? 0) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = length.at(-1) ?? 0;
  const chars = Array.from(text);
  const gap = tracking * size;
  const width = measure(kind, text, size) + gap * (chars.length - 1);
  const out: Glyph[] = [];
  let segment = 1;
  let prefix = '';
  let before = 0;
  chars.forEach((char, i) => {
    prefix += char;
    // La diferencia entre prefijos conserva el ajuste entre pares de letras de la fuente.
    const after = measure(kind, prefix, size);
    const own = after - before;
    const at = (total - width) / 2 + before + own / 2 + gap * i;
    before = after;
    while (segment < path.length - 1 && (length[segment] ?? 0) < at) segment++;
    const a = path[segment - 1] ?? ORIGIN;
    const b = path[segment] ?? ORIGIN;
    const from = length[segment - 1] ?? 0;
    const t = (at - from) / ((length[segment] ?? 0) - from || 1);
    out.push({
      char,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      width: own,
    });
  });
  return out;
}

/** Dibuja los rótulos; el canvas ya está escalado a px de la página. */
export function drawLabels(
  ctx: CanvasRenderingContext2D,
  labels: readonly PlacedLabel[],
  measure: Measure,
): void {
  const placed = labels.map((label) => ({ label, letters: glyphs(label, measure) }));
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = MAP.label.halo;
  for (const pass of ['halo', 'ink'] as const) {
    for (const { label, letters } of placed) {
      ctx.font = fontOf(label.kind, label.size);
      ctx.fillStyle = WATER.has(label.kind) ? MAP.label.water : MAP.label.ink;
      ctx.lineWidth = label.size > HALO.from ? HALO.large : HALO.small;
      ctx.globalAlpha = pass === 'halo' ? HALO.opacity : 1;
      for (const g of letters) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.angle);
        if (pass === 'halo') ctx.strokeText(g.char, 0, 0);
        else ctx.fillText(g.char, 0, 0);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
