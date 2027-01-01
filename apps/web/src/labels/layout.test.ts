import { NO_LEVEL } from '@ws/history';
import { NO_DIR, PLACE_KINDS, Water } from '@ws/worldgen';
import { describe, expect, it } from 'vitest';
import { Ground, type GroundView } from '../map/ground';
import { RiverCourses } from '../map/rivers';
import {
  type Cover,
  follow,
  type LabelFacts,
  type LabelLayout,
  layoutLabels,
  type MapLabel,
} from './layout';
import type { Measure } from './place';

const W = 128;
const H = 64;
/** La vista mide 640 × 320 px y muestra 128 × 64 celdas a escala 1. */
const PX = 5;
const SEA = 1;
const RANGE = 2;
const RIVER = 3;

/**
 * Mundo de prueba: mar al oeste (x < 40), después el estado 1 (40–84) y el 2 (84–128), una sierra arriba
 * (y < 16, desde x = 50) y un río que cruza la fila 40 hacia el mar.
 */
function world() {
  const n = W * H;
  const elevation = new Float32Array(n);
  const water = new Uint8Array(n);
  const province = new Uint16Array(n);
  const seaZone = new Uint16Array(n);
  const flow = new Float32Array(n);
  const flowDir = new Uint8Array(n).fill(NO_DIR);
  for (let i = 0; i < n; i++) {
    const x = i % W;
    const y = (i - x) / W;
    const sea = x < 40;
    water[i] = sea ? Water.ocean : Water.land;
    elevation[i] = sea ? (x < 30 ? -500 : -50) : y < 16 && x >= 50 ? 2000 : 100;
    seaZone[i] = sea ? 1 : 0;
    province[i] = x < 30 ? 0 : x < 84 ? 1 : 2;
    if (!sea && y === 40) {
      flow[i] = 5000;
      flowDir[i] = 4; // hacia el oeste
    }
  }
  const raster = {
    width: W,
    height: H,
    cellKm: 20,
    elevation,
    water,
    province,
    seaZone,
    flow,
    flowDir,
  };
  const kinds = ['ocean', 'sea', 'range', 'river'] as const;
  return {
    raster,
    provinces: { seatX: Float32Array.from([0, 60, 100]), seatY: Float32Array.from([0, 30, 50]) },
    seaZones: { sea: Uint16Array.from([0, SEA]) },
    places: {
      count: 3,
      name: ['', 'Odo', 'Pai', 'Lau'],
      kind: Uint8Array.from([0, ...kinds.slice(1).map((k) => PLACE_KINDS.indexOf(k))]),
      x: Float32Array.from([0, 20, 90, 80]),
      y: Float32Array.from([0, 32, 8, 40]),
      size: Float32Array.from([0, 1e6, 1.2e6, 900]),
    },
  } as unknown as LabelFacts['world'];
}

/** Cámara cenital sin perspectiva: cada celda mide `px` píxeles y el centro mira a (x, z). */
function flat(raster: GroundView['raster'], x = W / 2, z = H / 2, px = PX): Ground {
  const [width, height] = [W * PX, H * PX];
  const far = 1000;
  // Perspectiva con la cámara muy alta sobre (x, 0, z): a nivel del suelo la escala es `px`.
  const eyeY = 100;
  const sx = (2 * px * eyeY) / width;
  const sy = (2 * px * eyeY) / height;
  const a = -(far + 1) / (far - 1);
  const b = (-2 * far) / (far - 1);
  // Recorte = (sx·X, −sy·Z, a·(Y−eyeY) + b, −(Y − eyeY)) en coordenadas relativas a la cámara.
  const toClip = [
    sx, 0, 0, 0,
    0, 0, a, -1,
    0, -sy, 0, 0,
    -sx * x, sy * z, -a * eyeY + b, eyeY,
  ]; // prettier-ignore
  const fromClip = [
    1 / sx, 0, 0, 0,
    0, 0, -1 / sy, 0,
    x / b, eyeY / b, z / b, 1 / b,
    (a * x) / b, (a * eyeY) / b - 1, (a * z) / b, a / b,
  ]; // prettier-ignore
  return new Ground({
    toClip,
    fromClip,
    eye: [x, eyeY, z],
    heightScale: 0,
    width,
    height,
    reach: far,
    raster,
  });
}

const measure: Measure = (_, text, size) => text.length * size * 0.5;

interface Options {
  readonly facts?: Partial<LabelFacts>;
  readonly covers?: readonly Cover[];
  readonly previous?: readonly MapLabel[];
  readonly ground?: Ground;
}

function layout({ facts, covers = [], previous = [], ground }: Options = {}): LabelLayout {
  const w = world();
  const steps = layoutLabels({
    ground: ground ?? flat(w.raster),
    covers,
    measure,
    previous,
    facts: {
      world: w,
      courses: new RiverCourses(w),
      names: {
        place: (id) => w.places.name[id] ?? '',
        polity: (id) => ['', 'Neai', 'Oko'][id],
        town: (p) => ['', 'Paibe', 'Refe'][p],
      },
      political: true,
      detail: 'mid',
      symbolsFrom: 0,
      seaLevel: 0,
      frame: {
        owner: Uint32Array.from([0, 1, 2]),
        level: Uint8Array.from([NO_LEVEL, 3, 2]),
        capitals: new Map([[1, 1]]),
      },
      ...facts,
    },
  });
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

const ids = (l: LabelLayout) => l.labels.map(({ id }) => id).sort();
const find = (l: LabelLayout, id: string) => {
  const label = l.labels.find((x) => x.id === id);
  if (!label) throw new Error(`falta ${id}`);
  return label;
};
const cells = (label: MapLabel) => label.ground.map((g) => g.x);

describe('rótulos del mapa', () => {
  it('la cámara de prueba es coherente: ir y volver da el mismo px', () => {
    const ground = flat(world().raster);
    const g = ground.at(100, 50);
    expect(g?.x).toBeCloseTo(20, 6);
    expect(g?.z).toBeCloseTo(10, 6);
    expect(g && ground.toScreen(g)?.x).toBeCloseTo(100, 6);
  });

  it('en el modo político nombra estados, mares, la capital, la sierra, el río y las ciudades', () => {
    const all = layout();
    expect(ids(all)).toEqual([
      'capital:1',
      'city:2',
      'polity:1',
      'polity:2',
      `range:${RANGE}`,
      `river:${RIVER}`,
      `sea:${SEA}`,
    ]);
    expect(find(all, 'polity:1').text).toBe('NEAI');
    expect(all.missing).toBe(false);
  });

  it('cada nombre cae en lo que nombra', () => {
    const all = layout();
    for (const x of cells(find(all, 'polity:1'))) expect(x > 39 && x < 85).toBe(true);
    for (const x of cells(find(all, 'polity:2'))) expect(x > 83).toBe(true);
    for (const x of cells(find(all, `sea:${SEA}`))) expect(x < 40).toBe(true);
    for (const g of find(all, `range:${RANGE}`).ground) expect(g.z < 17 && g.x > 49).toBe(true);
    // El río se escribe del lado de arriba del cauce.
    for (const g of find(all, `river:${RIVER}`).ground) expect(g.z > 36 && g.z < 40).toBe(true);
  });

  it('de lejos, el modo político deja afuera sierras, ríos y ciudades; los físicos no', () => {
    expect(ids(layout({ facts: { detail: 'far' } }))).toEqual([
      'capital:1',
      'polity:1',
      'polity:2',
      `sea:${SEA}`,
    ]);
    const physical = layout({ facts: { detail: 'far', political: false, symbolsFrom: Infinity } });
    expect(ids(physical)).toEqual([`range:${RANGE}`, `river:${RIVER}`, `sea:${SEA}`]);
  });

  it('con el mar más bajo, la plataforma es tierra y el nombre se corre al mar que queda', () => {
    const middle = (l: LabelLayout) => {
      const xs = cells(find(l, `sea:${SEA}`));
      return xs.reduce((sum, x) => sum + x, 0) / xs.length;
    };
    const low = layout({ facts: { seaLevel: -120 } });
    // La plataforma va de la celda 30 a la 40: el mar pierde un cuarto y su medio se corre.
    expect(Math.max(...cells(find(low, `sea:${SEA}`)))).toBeLessThan(30);
    expect(middle(layout()) - middle(low)).toBeGreaterThan(3);
  });

  it('el tamaño sale de la parte de la región que se ve, no de la que tapa un panel', () => {
    const whole = find(layout(), 'polity:2');
    const cover = { left: 0, top: 0, right: 530, bottom: 320 };
    const part = find(layout({ covers: [cover] }), 'polity:2');
    expect(whole.size).toBeGreaterThan(28);
    expect(part.size).toBeLessThan(25);
  });

  it('ningún rótulo queda debajo de un panel', () => {
    const cover = { left: 0, top: 0, right: 420, bottom: 320 };
    for (const label of layout({ covers: [cover] }).labels) {
      for (const p of label.path) expect(p.x).toBeGreaterThan(cover.right);
    }
  });

  it('avisa si falta un nombre, y pone los demás', () => {
    const names = { place: () => 'Odo', polity: () => undefined, town: () => 'Refe' };
    const some = layout({ facts: { names } });
    expect(some.missing).toBe(true);
    expect(ids(some)).not.toContain('polity:1');
    expect(ids(some)).toContain('capital:1');
  });
});

describe('rótulos que siguen al mapa', () => {
  const raster = world().raster;

  it('si nada cambió, son los mismos', () => {
    const first = layout();
    const again = layout({ previous: first.labels });
    expect(new Set(again.labels)).toEqual(new Set(first.labels));
    for (const label of again.labels) expect(first.labels).toContain(label);
  });

  it('con la cámara un poco corrida se quedan en su lugar del mundo', () => {
    const first = layout();
    const moved = layout({ previous: first.labels, ground: flat(raster, W / 2 + 2) });
    expect(find(moved, 'polity:1')).toBe(find(first, 'polity:1'));
    const shown = follow(find(first, 'polity:1'), flat(raster, W / 2 + 2));
    expect(shown?.path[0]?.x).toBeCloseTo((find(first, 'polity:1').path[0]?.x ?? 0) - 2 * PX, 4);
  });

  it('corriendo el mapa de a poco, los nombres no saltan de un lugar a otro', () => {
    let previous = layout().labels;
    const names = ['polity:1', 'polity:2', `sea:${SEA}`, 'capital:1'];
    const jumps: string[] = [];
    for (let step = 1; step <= 20; step++) {
      const ground = flat(raster, W / 2 + step * 0.37, H / 2 + step * 0.13, PX * 1.004 ** step);
      const next = layout({ previous, ground }).labels;
      for (const id of names) {
        const [a, b] = [previous, next].map((list) => list.find((l) => l.id === id));
        if (a !== b) jumps.push(`${step}: ${id}`);
      }
      previous = next;
    }
    expect(jumps).toEqual([]);
  });

  it('al acercarse, el nombre de una región crece y el de una ciudad no', () => {
    const first = layout();
    const closer = flat(raster, W / 2, H / 2, PX * 2);
    const region = find(first, 'polity:1');
    expect(follow(region, closer)?.size).toBeCloseTo(region.size * 2, 4);
    const town = find(first, 'capital:1');
    expect(follow(town, closer)?.size).toBe(town.size);
  });

  it('si el estado crece mucho, el nombre se vuelve a ubicar', () => {
    const small = { owner: [0, 0, 1], level: [NO_LEVEL, NO_LEVEL, 2] };
    const frameOf = ({ owner, level }: typeof small) => ({
      owner: Uint32Array.from(owner),
      level: Uint8Array.from(level),
      capitals: new Map([[1, 2]]),
    });
    const first = layout({ facts: { frame: frameOf(small) } });
    const frame = frameOf({ ...small, owner: [0, 1, 1] });
    const after = layout({ previous: first.labels, facts: { frame } });
    expect(find(after, 'polity:1')).not.toBe(find(first, 'polity:1'));
    expect(Math.min(...cells(find(after, 'polity:1')))).toBeLessThan(84);
  });

  it('si el estado pierde la tierra donde estaba escrito, el nombre se muda', () => {
    const first = layout();
    const frame = {
      owner: Uint32Array.from([0, 2, 2]),
      level: Uint8Array.from([NO_LEVEL, 3, 2]),
      capitals: new Map([[2, 2]]),
    };
    const after = layout({ previous: first.labels, facts: { frame } });
    expect(ids(after)).not.toContain('polity:1');
    expect(ids(after)).toContain('capital:2');
  });
});
