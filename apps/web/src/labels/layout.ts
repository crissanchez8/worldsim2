// Qué nombres lleva el mapa y dónde (D79, D102): estados, mares, capitales, cordilleras, ríos y ciudades,
// en el orden de prioridad del Design System. El que no entra no se pone.
//
// Es un generador: cede el turno seguido, para repartir el trabajo entre cuadros. Cada rótulo queda
// atado al suelo (`GroundPoint`), así que sigue al mapa 3D cuando la cámara se mueve.
import { NO_LEVEL, type VisualFrame } from '@ws/history';
import { MAP_LABEL } from '@ws/ui/tokens';
import { isLake, PLACE_KINDS, Water, type WorldStatic } from '@ws/worldgen';
import type { Ground, GroundPoint } from '../map/ground';
import type { RiverCourses } from '../map/rivers';
import { cellAt } from '../map/wrap';
import {
  type Detail,
  KEEP,
  MARGIN_PX,
  MIN_REGION_PX2,
  OCEAN_FIT,
  POLITY,
  RANGE,
  RIVER,
  SEA_FIT,
  SEA_REACH,
  SURVEY,
  TOWN,
} from './config';
import { heart, largestParts, type Point } from './geometry';
import {
  type FitOptions,
  type LabelKind,
  LabelSpace,
  type Measure,
  type PlacedLabel,
  type PlacedRules,
  type Region,
  shownText,
} from './place';

/** Nombres visibles; `undefined` = todavía no llegó. */
export interface LabelNames {
  place(id: number): string;
  polity(id: number): string | undefined;
  /** El asentamiento de una provincia. */
  town(province: number): string | undefined;
}

export interface LabelFacts {
  readonly world: Pick<WorldStatic, 'raster' | 'provinces' | 'places' | 'seaZones'>;
  readonly courses: RiverCourses;
  readonly names: LabelNames;
  /** Modo político: estados y capitales. En los físicos, cordilleras y ríos también de lejos. */
  readonly political: boolean;
  readonly detail: Detail;
  /** Nivel desde el que se dibujan los asentamientos. */
  readonly symbolsFrom: number;
  /** m. */
  readonly seaLevel: number;
  readonly frame: Pick<VisualFrame, 'owner' | 'level' | 'capitals'> | null;
}

/** Rectángulo tapado por un panel (px de la vista). */
export interface Cover {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface MapLabel extends PlacedLabel {
  /** Estilo e id de lo que nombra. */
  readonly id: string;
  /** El suelo por el que pasa el texto. */
  readonly ground: readonly GroundPoint[];
  /** Símbolo al que acompaña: el texto se mueve con él y no cambia de tamaño. */
  readonly symbol?: { readonly ground: GroundPoint; readonly at: Point };
  /** Tamaño de su región cuando se ubicó (px2). */
  readonly area: number;
}

export interface LabelLayout {
  readonly labels: readonly MapLabel[];
  /** Falta algún nombre: conviene volver a probar. */
  readonly missing: boolean;
}

export interface LayoutInput {
  readonly ground: Ground;
  readonly covers: readonly Cover[];
  readonly facts: LabelFacts;
  readonly measure: Measure;
  readonly previous: readonly MapLabel[];
}

const lengthOf = (path: readonly Point[]) =>
  path.reduce((sum, p, i) => {
    const a = path[i - 1] ?? p;
    return sum + Math.hypot(p.x - a.x, p.y - a.y);
  }, 0);

/** El rótulo visto desde otra cámara; null si quedó detrás. */
export function follow(label: MapLabel, ground: Ground): PlacedLabel | null {
  const { kind, text, size, tracking, symbol } = label;
  if (symbol) {
    const at = ground.toScreen(symbol.ground);
    if (!at) return null;
    const [dx, dy] = [at.x - symbol.at.x, at.y - symbol.at.y];
    const path = label.path.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    return { kind, text, size, tracking, path };
  }
  const path: Point[] = [];
  for (const g of label.ground) {
    const p = ground.toScreen(g);
    if (!p) return null;
    path.push(p);
  }
  return { kind, text, size: size * (lengthOf(path) / lengthOf(label.path)), tracking, path };
}

/** La vista muestreada en una grilla: de quién es, qué mar y qué altura hay en cada punto. */
class Survey {
  readonly step: number;
  readonly cols: number;
  readonly rows: number;
  /** Estado dueño (0 = nadie). */
  readonly polity: Uint32Array;
  /** Mar u océano (`PlaceStatic`; 0 = tierra o lago). */
  readonly sea: Uint16Array;
  /** Altura de la tierra (m; −1 = agua o nada). */
  readonly height: Float32Array;
  readonly x: Float32Array;
  readonly z: Float32Array;

  constructor(width: number, height: number) {
    this.step = Math.max(SURVEY.stepPx, Math.sqrt((width * height) / SURVEY.maxSamples));
    this.cols = Math.ceil(width / this.step);
    this.rows = Math.ceil(height / this.step);
    const count = this.cols * this.rows;
    this.polity = new Uint32Array(count);
    this.sea = new Uint16Array(count);
    this.height = new Float32Array(count).fill(-1);
    this.x = new Float32Array(count);
    this.z = new Float32Array(count);
  }

  index(x: number, y: number): number {
    const col = Math.floor(x / this.step);
    const row = Math.floor(y / this.step);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }

  point(i: number): Point {
    const col = i % this.cols;
    return { x: (col + 0.5) * this.step, y: ((i - col) / this.cols + 0.5) * this.step };
  }

  region(samples: readonly number[], inside: (i: number) => boolean): Region {
    // Para encontrar el eje de una región grande alcanza con una muestra de cada cuatro.
    const coarse = samples.length > SURVEY.coarseFrom;
    const used = coarse
      ? samples.filter((i) => (i % this.cols) % 2 === 0 && Math.floor(i / this.cols) % 2 === 0)
      : samples;
    return {
      points: used.map((i) => this.point(i)),
      step: coarse ? this.step * 2 : this.step,
      inside: (x, y) => {
        const i = this.index(x, y);
        return i >= 0 && inside(i);
      },
    };
  }
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Distancia E-O más corta (celdas). */
const wrapped = (dx: number, width: number) => dx - Math.round(dx / width) * width;
/** Un rótulo recalculado que cae a menos de esto del anterior es el mismo (px). */
const SAME_PX = 3;

class Layouter {
  readonly labels: MapLabel[] = [];
  missing = false;
  readonly space: LabelSpace;
  private readonly input: LayoutInput;
  private readonly previous: ReadonlyMap<string, MapLabel>;
  private readonly survey: Survey;

  constructor(input: LayoutInput) {
    this.input = input;
    const { width, height } = input.ground.view;
    this.survey = new Survey(width, height);
    this.previous = new Map(input.previous.map((l) => [l.id, l]));
    this.space = new LabelSpace(input.measure, (p) => this.open(p));
  }

  /** A la vista: lejos de los bordes y fuera de los paneles. */
  private open({ x, y }: Point): boolean {
    const { width, height } = this.input.ground.view;
    const m = MARGIN_PX;
    if (x < m || y < m || x > width - m || y > height - m) return false;
    return !this.input.covers.some(
      (c) => x > c.left - m && x < c.right + m && y > c.top - m && y < c.bottom + m,
    );
  }

  *run(): Generator<undefined, LabelLayout> {
    yield* this.look();
    const { political, detail } = this.input.facts;
    yield;
    const towns = this.towns();
    for (const t of towns) {
      this.space.reserve(t.at, t.capital ? TOWN.capitalRadius : TOWN.radius);
    }
    if (political) yield* this.polities();
    yield* this.seas();
    yield* this.name(
      'capital',
      towns.filter((t) => t.capital),
      TOWN.capitalGap,
    );
    if (!political || detail !== 'far') {
      yield* this.ranges();
      yield* this.rivers();
    }
    const from = TOWN.named[detail];
    yield* this.name(
      'city',
      towns.filter((t) => !t.capital && t.level >= from),
      TOWN.gap,
    );
    return { labels: this.labels, missing: this.missing };
  }

  private *look(): Generator<undefined, void> {
    const { ground, facts } = this.input;
    const { world, seaLevel, frame } = facts;
    const { raster, seaZones } = world;
    const s = this.survey;
    for (let row = 0; row < s.rows; row++) {
      if (row % SURVEY.rowsPerTurn === 0) yield;
      for (let col = 0; col < s.cols; col++) {
        const i = row * s.cols + col;
        const p = s.point(i);
        if (!this.open(p)) continue;
        const g = ground.at(p.x, p.y);
        const cell = g && cellAt(raster.width, raster.height, g.x, g.z);
        if (!cell) continue;
        const c = cell.y * raster.width + cell.x;
        s.x[i] = g.x;
        s.z[i] = g.z;
        const water = raster.water[c];
        const elevation = raster.elevation[c] ?? 0;
        if (water === Water.ocean && elevation < seaLevel) {
          s.sea[i] = seaZones.sea[raster.seaZone[c] ?? 0] ?? 0;
        } else if (!isLake(water)) {
          s.height[i] = Math.max(0, elevation);
          s.polity[i] = frame?.owner[raster.province[c] ?? 0] ?? 0;
        }
      }
    }
  }

  /** Deja el rótulo anterior si todavía entra en su lugar. */
  private keep(id: string, text: string, least: number, area: number, rules: PlacedRules): boolean {
    const old = this.previous.get(id);
    if (old?.text !== text) return false;
    const now = follow(old, this.input.ground);
    if (!now || now.size < least) return false;
    const scale = now.size / old.size;
    if (scale > KEEP.scale || scale < 1 / KEEP.scale) return false;
    // Si su región creció, puede haber lugar para un nombre más grande.
    if (area > old.area * scale * scale * KEEP.region) return false;
    if (!this.space.tryAdd(now, { ...rules, tips: 1, air: KEEP.air })) return false;
    this.labels.push(old);
    return true;
  }

  /** Ata al suelo el último rótulo puesto. */
  private pin(id: string, area: number, symbol?: MapLabel['symbol']): void {
    const label = this.space.labels.at(-1);
    if (!label) return;
    const ground: GroundPoint[] = [];
    if (!symbol) {
      for (const p of label.path) {
        const g = this.input.ground.at(p.x, p.y);
        if (!g) return;
        ground.push(g);
      }
    }
    const old = this.previous.get(id);
    const now = old?.text === label.text && follow(old, this.input.ground);
    const same =
      now &&
      Math.abs(now.size - label.size) < 0.5 &&
      [0, -1].every((end) => {
        const [a, b] = [now.path.at(end), label.path.at(end)];
        return a && b && Math.hypot(a.x - b.x, a.y - b.y) < SAME_PX;
      });
    this.labels.push(same ? old : { ...label, id, ground, area, ...(symbol && { symbol }) });
  }

  /** Pone un nombre a lo largo de su región, que mide `area` px2 a la vista. */
  private fit(
    id: string,
    kind: LabelKind,
    name: string,
    area: number,
    region: Region,
    fit: FitOptions,
  ): void {
    const rules = { region, overflow: fit.overflow };
    if (this.keep(id, shownText(kind, name), fit.min / KEEP.scale, area, rules)) return;
    if (this.space.along(kind, name, region, fit)) this.pin(id, area);
  }

  private *polities(): Generator<undefined, void> {
    const { names, detail } = this.input.facts;
    const s = this.survey;
    const parts = [...largestParts(s.polity, s.cols)].sort(
      ([a, one], [b, other]) => other.length - one.length || a - b,
    );
    yield;
    for (const [id, part] of parts) {
      const area = part.length * s.step * s.step;
      if (area < MIN_REGION_PX2) break;
      const name = names.polity(id);
      if (name === undefined) {
        this.missing = true;
        continue;
      }
      const { min, max, perSide, fit } = POLITY;
      const size = Math.round(clamp(Math.sqrt(area) / perSide, min, max[detail]));
      const region = s.region(part, (i) => s.polity[i] === id);
      this.fit(`polity:${id}`, 'polity', name, area, region, { ...fit, min, max: size });
      yield;
    }
  }

  private *seas(): Generator<undefined, void> {
    const { world, names } = this.input.facts;
    const s = this.survey;
    const { size, kind } = world.places;
    const parts = [...largestParts(s.sea, s.cols)].sort(
      ([a], [b]) => (size[b] ?? 0) - (size[a] ?? 0) || a - b,
    );
    yield;
    const { share, min, max, flatness } = SEA_REACH;
    for (const [id, part] of parts) {
      const area = part.length * s.step * s.step;
      if (area < MIN_REGION_PX2) continue;
      // Alrededor de la parte más abierta: un océano entero da vueltas a los continentes.
      const center = s.point(heart(part, s.cols));
      const reach = clamp(Math.sqrt(area) * share, min, max);
      const near = part.filter((i) => {
        const p = s.point(i);
        return Math.hypot(p.x - center.x, (p.y - center.y) * flatness) < reach;
      });
      const ocean = PLACE_KINDS[kind[id] ?? 0] === 'ocean';
      const region = s.region(near, (i) => s.sea[i] === id);
      this.fit(`sea:${id}`, 'sea', names.place(id), area, region, ocean ? OCEAN_FIT : SEA_FIT);
      yield;
    }
  }

  private *ranges(): Generator<undefined, void> {
    const { world, names, detail } = this.input.facts;
    const { places, raster } = world;
    const s = this.survey;
    const ranges: { id: number; x: number; z: number; reach: number }[] = [];
    for (let id = 1; id <= places.count; id++) {
      if (PLACE_KINDS[places.kind[id] ?? 0] !== 'range') continue;
      const reach = (Math.sqrt(places.size[id] ?? 0) / raster.cellKm) * RANGE.reach;
      ranges.push({ id, x: places.x[id] ?? 0, z: places.y[id] ?? 0, reach });
    }
    // Cada punto alto es de la cordillera que tiene más cerca, en proporción a su tamaño.
    const owner = new Uint16Array(s.height.length);
    for (let i = 0; i < owner.length; i++) {
      if ((s.height[i] ?? 0) <= RANGE.fromM) continue;
      let least = 1;
      for (const r of ranges) {
        const dx = wrapped((s.x[i] ?? 0) - r.x, raster.width);
        const away = Math.hypot(dx, (s.z[i] ?? 0) - r.z) / r.reach;
        if (away >= least) continue;
        least = away;
        owner[i] = r.id;
      }
    }
    yield;
    const parts = [...largestParts(owner, s.cols)].sort(
      ([a, one], [b, other]) => other.length - one.length || a - b,
    );
    for (const [id, part] of parts) {
      const area = part.length * s.step * s.step;
      if (area < MIN_REGION_PX2) break;
      const region = s.region(part, (i) => (s.height[i] ?? 0) > RANGE.insideM);
      this.fit(`range:${id}`, 'range', names.place(id), area, region, {
        ...RANGE.fit,
        max: RANGE.max[detail],
      });
      yield;
    }
  }

  private *rivers(): Generator<undefined, void> {
    const { ground, facts, measure } = this.input;
    const { world, courses, names, detail } = facts;
    const { places, raster } = world;
    const { tracking, size: sizes } = MAP_LABEL.river;
    const size = sizes[detail];
    const rivers: { id: number; flow: number }[] = [];
    for (let id = 1; id <= places.count; id++) {
      if (PLACE_KINDS[places.kind[id] ?? 0] !== 'river') continue;
      const [x, z] = [places.x[id] ?? 0, places.y[id] ?? 0];
      const flow = raster.flow[z * raster.width + x] ?? 0;
      const at = flow >= RIVER.named[detail] && ground.toScreen({ x, z, m: 0 });
      const { width, height } = ground.view;
      // Con margen: el medio del río puede quedar afuera y un tramo, a la vista.
      if (
        at &&
        at.x > -width / 2 &&
        at.x < width * 1.5 &&
        at.y > -height / 2 &&
        at.y < height * 1.5
      )
        rivers.push({ id, flow });
    }
    rivers.sort((a, b) => b.flow - a.flow || a.id - b.id);
    for (const { id } of rivers) {
      const name = names.place(id);
      if (!this.keep(`river:${id}`, name, size / KEEP.scale, 0, {})) {
        const course = courses.of(id, RIVER.course[detail], RIVER.reach);
        const line = course.map(([x, z]) => ground.toScreen({ x, z, m: ground.elevation(x, z) }));
        const wide = measure('river', name, size) + tracking * size * (name.length - 1);
        const path = this.straightest(line, wide * RIVER.room, size);
        if (path && this.space.tryAdd({ kind: 'river', text: name, size, tracking, path })) {
          this.pin(`river:${id}`, 0);
        }
      }
      yield;
    }
  }

  /** El tramo más derecho del río donde entra el texto, corrido por encima del cauce. */
  private straightest(
    line: readonly (Point | null)[],
    wide: number,
    size: number,
  ): readonly Point[] | null {
    let best: { direct: number; path: readonly Point[] } | null = null;
    for (let a = 0; a < line.length; a += 3) {
      const run: Point[] = [];
      let length = 0;
      for (let b = a; b < line.length && length < wide; b++) {
        const p = line[b];
        if (!p) break;
        const last = run.at(-1);
        if (last) length += Math.hypot(p.x - last.x, p.y - last.y);
        run.push(p);
      }
      const first = run[0];
      const end = run.at(-1);
      if (length < wide || !first || !end) continue;
      const direct = Math.hypot(end.x - first.x, end.y - first.y) / length;
      const steep = Math.abs(end.y - first.y) > RIVER.steep * Math.abs(end.x - first.x);
      if (direct < RIVER.straight || steep || direct <= (best?.direct ?? 0)) continue;
      if (end.x < first.x) run.reverse();
      const path = above(run, size * RIVER.lift);
      if (this.space.room(path, size)) best = { direct, path };
    }
    return best?.path ?? null;
  }

  private towns(): readonly Town[] {
    const { ground, facts } = this.input;
    const { frame, world, political, symbolsFrom } = facts;
    if (!frame) return [];
    const { seatX, seatY } = world.provinces;
    const capitals = new Set(political ? frame.capitals.values() : []);
    const towns: Town[] = [];
    for (let province = 1; province < frame.level.length; province++) {
      const level = frame.level[province] ?? NO_LEVEL;
      const capital = capitals.has(province);
      if (level === NO_LEVEL || (!capital && level < symbolsFrom)) continue;
      const [x, z] = [seatX[province] ?? 0, seatY[province] ?? 0];
      const spot = { x, z, m: ground.elevation(x, z) };
      const at = ground.toScreen(spot);
      if (at && this.open(at)) towns.push({ province, level, capital, ground: spot, at });
    }
    return towns.sort((a, b) => b.level - a.level || a.province - b.province);
  }

  private *name(
    kind: 'capital' | 'city',
    towns: readonly Town[],
    gap: number,
  ): Generator<undefined, void> {
    const { names, detail } = this.input.facts;
    const size = MAP_LABEL[kind].size[detail];
    if (size === null) return;
    for (const { province, at, ground } of towns) {
      const text = names.town(province);
      if (text === undefined) {
        this.missing = true;
        continue;
      }
      const id = `${kind}:${province}`;
      if (this.keep(id, text, size, 0, { own: at })) continue;
      if (this.space.beside(kind, text, at, size, gap)) this.pin(id, 0, { ground, at });
      yield;
    }
  }
}

interface Town {
  readonly province: number;
  readonly level: number;
  readonly capital: boolean;
  readonly ground: GroundPoint;
  readonly at: Point;
}

/** Puntos de la curva de un río (count). */
const RIVER_POINTS = 6;

/** Curva que pasa por el principio, el medio y el fin del tramo, corrida `lift` px hacia arriba. */
function above(run: readonly Point[], lift: number): readonly Point[] {
  const a = run[0] ?? { x: 0, y: 0 };
  const c = run.at(-1) ?? a;
  const b = run[run.length >> 1] ?? a;
  const length = Math.hypot(c.x - a.x, c.y - a.y) || 1;
  const up = { x: ((c.y - a.y) / length) * lift, y: (-(c.x - a.x) / length) * lift };
  const at = (p: number, q: number, r: number, f: number) =>
    (1 - f) * (1 - f) * p + 2 * f * (1 - f) * (2 * q - (p + r) / 2) + f * f * r;
  return Array.from({ length: RIVER_POINTS + 1 }, (_, i) => {
    const f = i / RIVER_POINTS;
    return { x: at(a.x, b.x, c.x, f) + up.x, y: at(a.y, b.y, c.y, f) + up.y };
  });
}

export function layoutLabels(input: LayoutInput): Generator<undefined, LabelLayout> {
  return new Layouter(input).run();
}
