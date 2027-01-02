// La capa de rótulos: un canvas 2D sobre el mapa 3D (D79). Cada nombre está atado al suelo y sigue a la
// cámara; cuando ella se queda quieta, o cambia la historia, los lugares se recalculan de a poco para no
// trabar el cuadro. No recibe el mouse.
import { MAP_LABEL } from '@ws/ui/tokens';
import type { Ground } from '../map/ground';
import { type Detail, LAYER } from './config';
import { createMeasure, imageMove, type LabelImage, labelImage, loadLabelFonts } from './draw';
import {
  type Cover,
  follow,
  type LabelFacts,
  type LabelLayout,
  type LabelNames,
  layoutLabels,
  type MapLabel,
} from './layout';
import type { LabelKind, Measure } from './place';

/** Lo que la capa necesita de la vista en cada cuadro. */
export interface LabelView {
  /** Cambia cada vez que el suelo se ve distinto. */
  readonly stamp: number;
  readonly detail: Detail;
  readonly symbolsFrom: number;
  ground(): Ground;
}

/** Lo que se muestra: cambia con el año y con el modo del mapa. */
export type LabelScene = Pick<LabelFacts, 'political' | 'seaLevel' | 'frame'>;

/** Los paneles que tapan el mapa llevan este atributo; con `items`, tapan sus hijos y no el panel. */
const COVERS = '[data-covers-map=""], [data-covers-map="items"] > *';

interface Shown {
  readonly label: MapLabel;
  /** Cuándo empezó a aparecer o a irse (ms); espera a que haya imagen. */
  since: number;
  leaving: boolean;
  image: LabelImage | null;
  /** La imagen se trazó para la cámara de ahora. */
  sharp: boolean;
}

interface Job {
  readonly steps: Generator<undefined, LabelLayout>;
  readonly stamp: number;
}

const copyOf = (frame: LabelScene['frame']): LabelScene['frame'] =>
  frame && {
    owner: frame.owner.slice(),
    level: frame.level.slice(),
    capitals: new Map(frame.capitals),
  };

const sameValues = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** El mismo mapa político, los mismos asentamientos y las mismas capitales. */
function sameFrame(a: LabelScene['frame'], b: LabelScene['frame']): boolean {
  if (!a || !b) return a === b;
  return (
    sameValues(a.owner, b.owner) &&
    sameValues(a.level, b.level) &&
    a.capitals.size === b.capitals.size &&
    [...a.capitals].every(([polity, province]) => b.capitals.get(polity) === province)
  );
}

export class LabelLayer {
  private readonly container: HTMLElement;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly measure: Measure | null;
  private readonly fixed: Pick<LabelFacts, 'world' | 'courses'>;
  private readonly dpr: number;
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');
  private ready = false;
  private disposed = false;

  private names: LabelNames | null = null;
  private scene: LabelScene | null = null;
  /** La escena con la que se ubicaron los rótulos. */
  private used: LabelScene | null = null;
  private stale = true;

  private covers: readonly Cover[] = [];
  private coversAt = -Infinity;
  private stamp = -1;
  private movedAt = -Infinity;
  private job: Job | null = null;
  private placedStamp = -1;
  private placedAt = -Infinity;
  private placed: readonly MapLabel[] = [];
  private shown: readonly Shown[] = [];

  constructor(container: HTMLElement, fixed: Pick<LabelFacts, 'world' | 'courses'>, dpr: number) {
    this.container = container;
    this.fixed = fixed;
    this.dpr = dpr;
    const { canvas } = this;
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
    });
    container.append(canvas);
    this.ctx = canvas.getContext('2d');
    this.measure = this.ctx && createMeasure(this.ctx);
    void loadLabelFonts(Object.keys(MAP_LABEL) as LabelKind[])
      // Sin las fuentes propias se escribe con las del sistema.
      .catch(() => undefined)
      .then(() => {
        this.ready = true;
      });
  }

  /** Nombres en el idioma de la página. */
  setNames(names: LabelNames | null): void {
    this.names = names;
    this.stale = true;
  }

  show(scene: LabelScene): void {
    this.scene = scene;
    const { used } = this;
    if (
      used?.political !== scene.political ||
      Math.round(used.seaLevel) !== Math.round(scene.seaLevel) ||
      !sameFrame(used.frame, scene.frame)
    ) {
      this.stale = true;
    }
  }

  /** Los rótulos puestos (para las pruebas). */
  get labels(): readonly MapLabel[] {
    return this.placed;
  }

  /** Un cuadro: avanza el cálculo y redibuja si algo cambió. */
  frame(time: number, view: LabelView): void {
    if (!this.ready || this.disposed) return;
    const moved = view.stamp !== this.stamp;
    if (moved) {
      this.stamp = view.stamp;
      this.movedAt = time;
    }
    if (time - this.coversAt >= LAYER.coversMs) {
      this.coversAt = time;
      this.findCovers();
    }
    if (moved) for (const s of this.shown) s.sharp = false;
    const changed = this.work(time, view);
    const settled = time - this.movedAt >= LAYER.settledMs;
    // Un cuadro más después del fundido, para dejarlo en su opacidad final.
    const busy = this.shown.some(
      (s) => !s.image || (settled && !s.sharp) || time - s.since < LAYER.fadeMs * 2,
    );
    if (moved || changed || busy) this.draw(time, view.ground(), settled);
  }

  private findCovers(): void {
    const origin = this.container.getBoundingClientRect();
    const covers = [...document.querySelectorAll(COVERS)]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({
        left: r.left - origin.left,
        top: r.top - origin.top,
        right: r.right - origin.left,
        bottom: r.bottom - origin.top,
      }));
    const flat = (list: readonly Cover[]) =>
      list.flatMap((c) => [c.left, c.top, c.right, c.bottom]);
    if (sameValues(flat(covers), flat(this.covers))) return;
    this.covers = covers;
    this.stale = true;
  }

  /** Calcula un rato. Devuelve si terminó y hay rótulos nuevos. */
  private work(time: number, view: LabelView): boolean {
    const { scene, names, measure } = this;
    if (!scene || !names || !measure) return false;
    if (!this.job) {
      if (!this.stale && this.placedStamp === this.stamp) return false;
      // Quieta, enseguida; en movimiento o con la historia corriendo, cada tanto.
      const settled = time - this.movedAt >= LAYER.settledMs && this.placedStamp !== this.stamp;
      if (!settled && time - this.placedAt < LAYER.everyMs) return false;
      this.used = { ...scene, frame: copyOf(scene.frame) };
      this.stale = false;
      this.job = {
        stamp: this.stamp,
        steps: layoutLabels({
          ground: view.ground(),
          covers: this.covers,
          facts: {
            ...this.fixed,
            ...this.used,
            names,
            detail: view.detail,
            symbolsFrom: view.symbolsFrom,
          },
          measure,
          previous: this.placed,
        }),
      };
    }
    const until = performance.now() + LAYER.budgetMs;
    let step = this.job.steps.next();
    while (!step.done && performance.now() < until) step = this.job.steps.next();
    if (!step.done) return false;
    this.placedStamp = this.job.stamp;
    this.placedAt = time;
    this.job = null;
    if (step.value.missing) this.stale = true;
    this.swap(step.value.labels, time);
    return true;
  }

  /** Cambia los rótulos: los que siguen no se tocan, los demás aparecen o se van de a poco. */
  private swap(labels: readonly MapLabel[], time: number): void {
    const next = new Set(labels);
    const here = new Set(this.shown.filter((s) => !s.leaving).map((s) => s.label));
    for (const s of this.shown) {
      if (s.leaving || next.has(s.label)) continue;
      s.leaving = true;
      s.since = time;
    }
    this.shown = [
      ...this.shown.filter((s) => s.image && !(s.leaving && time - s.since >= LAYER.fadeMs)),
      ...this.shown.filter((s) => !s.image && !s.leaving),
      ...labels
        .filter((label) => !here.has(label))
        .map((label) => ({ label, since: time, leaving: false, image: null, sharp: false })),
    ];
    this.placed = labels;
  }

  private draw(time: number, ground: Ground, settled: boolean): void {
    const { ctx, canvas, measure, dpr } = this;
    if (!ctx || !measure) return;
    const width = Math.round(ground.view.width * dpr);
    const height = Math.round(ground.view.height * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    let budget: number = LAYER.imagesPerFrame;
    for (const s of this.shown) {
      const now = follow(s.label, ground);
      if (!now) continue;
      if (budget > 0 && !s.leaving && (!s.image || (settled && !s.sharp))) {
        if (!s.image) s.since = time;
        s.image = labelImage(now, measure, dpr);
        s.sharp = settled;
        budget--;
      }
      if (!s.image) continue;
      const t = this.still.matches ? 1 : Math.min(1, (time - s.since) / LAYER.fadeMs);
      ctx.globalAlpha = s.leaving ? 1 - t : t;
      if (ctx.globalAlpha === 0) continue;
      const { image, from, left, top } = s.image;
      const { a, b, x, y } = imageMove(from, now);
      ctx.setTransform(a * dpr, b * dpr, -b * dpr, a * dpr, x * dpr, y * dpr);
      ctx.drawImage(image, left, top, image.width / dpr, image.height / dpr);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.canvas.remove();
  }
}
