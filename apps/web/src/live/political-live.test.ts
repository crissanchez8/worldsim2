// Color político de punta a punta con un mundo chico REAL (los de grilla no forman polities): el
// Worker en el mismo proceso manda las semillas con cada lote, el espejo se colorea por lotes y da
// lo mismo que recalcular de una vez, ningún año tiene vecinos en choque, y guardar → cargar el
// `.wsim` da los mismos colores (D63: igual en vivo, al rebobinar y con un archivo).
import { decodeWsim, History } from '@ws/history';
import { Sim } from '@ws/sim';
import { createGridWorld, generateWorld, worldParams, type WorldStatic } from '@ws/worldgen';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PoliticalTrack } from '../map/political';
import { syntheticHistory } from '../map/political-fixture';
import { SimClient, type SimWorkerLike } from '../worker/sim-client';
import { SimEngine } from '../worker/sim-engine';
import type { SimRequest, SimResponse } from '../worker/sim-protocol';
import { LiveSession } from './live-session';

// Genera un mundo chico y simula miles de años: lento bajo `pnpm check` y en el CI (L-017).
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

/** Años simulados: las primeras polities del mundo chico (seed 1) aparecen hacia k ≈ 2300. */
const YEARS = 4000;

/** Worker en el mismo proceso (mensajes copiados, L-023) y bucle de cuadros manual. */
function rig(world: WorldStatic, options: { file?: Uint8Array } = {}) {
  const tasks: (() => void)[] = [];
  const seeds: number[] = [];
  let clock = 0;
  const fake: SimWorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (message: SimRequest) => {
      engine.handle(structuredClone(message));
    },
    terminate: () => undefined,
  };
  const engine = new SimEngine({
    post: (message: SimResponse) => {
      if (message.type === 'ready' || message.type === 'batch') seeds.push(...message.seeds);
      fake.onmessage?.({ data: structuredClone(message) } as MessageEvent<SimResponse>);
    },
    schedule: (run) => tasks.push(run),
    now: () => clock++,
    sliceMs: 64,
  });
  let pending: ((t: number) => void) | null = null;
  const frames: { k: number; political: Uint8Array }[] = [];
  const session = new LiveSession(
    world,
    {
      onFrame: (_frame, k, political) => frames.push({ k, political }),
      onStatus: () => undefined,
      onError: (m) => {
        throw new Error(m);
      },
    },
    {
      ...options,
      createClient: (events) => new SimClient(fake, events),
      loop: {
        request: (run) => {
          pending = run;
          return 1;
        },
        cancel: () => {
          pending = null;
        },
      },
    },
  );
  return {
    session,
    engine,
    seeds,
    frames,
    work: () => {
      while (tasks.length > 0) tasks.shift()?.();
    },
    frame: (t: number) => {
      const run = pending;
      pending = null;
      run?.(t);
    },
  };
}

/** Recorre los dueños año por año desde el espejo. */
function* owners(history: History): Generator<[number, Uint32Array]> {
  for (let k = 0; k <= history.years; k++) yield [k, history.frameAtIndex(k).owner];
}

describe('color político de punta a punta (mundo chico real)', () => {
  let world: WorldStatic;
  let live: ReturnType<typeof rig>;
  let file: Uint8Array;
  let finalSeeds: Map<number, number>;

  beforeAll(async () => {
    world = generateWorld(
      worldParams({ seed: 1, size: 'small', mapType: 'continents', landFraction: 0.3 }),
    );
    // En pausa al principio; el Worker simula por lotes hasta YEARS.
    live = rig(world);
    live.session.setSpeed(0);
    live.engine.handle({ type: 'target', k: YEARS });
    live.work();
    file = (await live.session.save()).bytes;
    const final = Sim.load(world, decodeWsim(file).final);
    finalSeeds = new Map([...final.ctx.state.polity.entries()].map(([id, r]) => [id, r.colorSeed]));
  });

  it('el Worker manda la semilla de cada polity una vez, con el lote en que aparece', () => {
    expect(live.engine.head).toBe(YEARS);
    expect(finalSeeds.size).toBeGreaterThan(10);
    const sent = new Map<number, number>();
    for (let i = 0; i < live.seeds.length; i += 2) {
      const id = live.seeds[i] ?? 0;
      expect(sent.has(id)).toBe(false);
      sent.set(id, live.seeds[i + 1] ?? 0);
    }
    expect(sent).toEqual(finalSeeds);
    const report = live.session.political?.report();
    expect(report?.missingSeeds).toBe(0);
    expect(report?.years).toBe(YEARS);
    expect(report?.unresolved).toBe(0);
  });

  it('quien ya gobierna no figura como su propio heredero', async () => {
    const { state } = Sim.load(world, decodeWsim(file).final).ctx;
    const titles = [...state.title.entries()]
      .map(([, title]) => title)
      .filter((title) => title.destroyed === 0 && title.holder !== 0);
    // El estado guarda así "sin heredero todavía": hace falta al menos un caso.
    const own = titles.find((title) => title.heir === title.holder);
    const other = titles.find((title) => title.heir !== 0 && title.heir !== title.holder);
    if (!own || !other) throw new Error('faltan casos en el mundo de prueba');
    const inspect = async (kind: 'polity' | 'person', id: number) => {
      const result = live.session.inspect(YEARS, { kind, id });
      live.work();
      return (await result).detail;
    };
    expect(await inspect('polity', own.polity)).toMatchObject({ ruler: own.holder, heir: 0 });
    expect(await inspect('person', own.holder)).toMatchObject({ rules: [own.polity], heirOf: [] });
    expect(await inspect('polity', other.polity)).toMatchObject({ heir: other.heir });
    expect(await inspect('person', other.heir)).toMatchObject({ heirOf: [other.polity] });
  });

  it('ningún año tiene polities vecinas por tierra con colores en choque', () => {
    const track = live.session.political;
    const history = live.session.history;
    if (!track || !history) throw new Error('sin sesión');
    let clashes = 0;
    for (const [k, owner] of owners(history)) clashes += track.clashesAt(owner, k);
    expect(clashes).toBe(0);
  });

  it('coloreado por lotes en vivo = recalculado de una vez con las semillas del estado final', () => {
    const track = live.session.political;
    const history = live.session.history;
    if (!track || !history) throw new Error('sin sesión');
    const mirror = History.fromData(world, history.data);
    const whole = new PoliticalTrack(world, mirror);
    whole.addSeeds([...finalSeeds].flat());
    whole.sync(mirror);
    let differ = 0;
    for (const [k, owner] of owners(history)) {
      const a = track.slotsAt(owner, k);
      const b = whole.slotsAt(owner, k);
      for (let p = 0; p < a.length; p++) if (a[p] !== b[p]) differ++;
    }
    expect(differ).toBe(0);
    // Rebobinar a un año con polities: el mapa recibe esos slots.
    const k = YEARS - 300;
    live.session.scrub(k);
    const shown = live.frames.at(-1);
    expect(shown?.k).toBe(k);
    expect(shown?.political).toEqual(whole.slotsAt(history.frameAtIndex(k).owner, k));
    expect(shown?.political.some((s) => s !== 255)).toBe(true);
  });

  it('guardar y cargar el .wsim da los mismos colores en todos los años', () => {
    const loaded = rig(world, { file: file.slice() });
    const a = live.session.political;
    const b = loaded.session.political;
    const history = loaded.session.history;
    if (!a || !b || !history) throw new Error('sin sesión');
    expect(history.years).toBe(YEARS);
    expect(b.report()).toMatchObject({ missingSeeds: 0, years: YEARS });
    let differ = 0;
    for (const [k, owner] of owners(history)) {
      const x = a.slotsAt(owner, k);
      const y = b.slotsAt(owner, k);
      for (let p = 0; p < x.length; p++) if (x[p] !== y[p]) differ++;
    }
    expect(differ).toBe(0);
    // El mapa del archivo arranca en el año guardado, con su color.
    const first = loaded.frames[0];
    expect(first?.k).toBe(YEARS);
    expect(first?.political).toEqual(b.slotsAt(history.frameAtIndex(YEARS).owner, YEARS));
  });
});

describe('color político en la sesión (historia sintética, con cambios de color)', () => {
  it('el mapa recibe los slots del año mostrado al rebobinar, no los de la cabeza', () => {
    const grid = createGridWorld({ seed: 11, width: 24, height: 12 });
    const years = 1500;
    const h = syntheticHistory(grid, years, 7);
    // Worker falso: contesta `init` con la historia ya grabada (como un archivo de otra versión).
    const fake: SimWorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: (message: SimRequest) => {
        if (message.type !== 'init') return;
        const ready: SimResponse = {
          type: 'ready',
          data: h.data,
          endK: years,
          canContinue: false,
          engineVersion: 'test',
          registry: {
            polities: [],
            settlements: [],
            cultures: [],
            languages: [],
            persons: [],
            wars: [],
            titles: [],
          },
          seeds: h.seeds,
        };
        fake.onmessage?.({ data: structuredClone(ready) } as MessageEvent<SimResponse>);
      },
      terminate: () => undefined,
    };
    const frames: { k: number; political: Uint8Array }[] = [];
    const session = new LiveSession(
      grid,
      {
        onFrame: (_frame, k, political) => frames.push({ k, political }),
        onStatus: () => undefined,
        onError: (m) => {
          throw new Error(m);
        },
      },
      {
        createClient: (events) => new SimClient(fake, events),
        loop: { request: () => 1, cancel: () => undefined },
      },
    );
    const track = session.political;
    const history = session.history;
    if (!track || !history) throw new Error('sin sesión');
    expect(track.report().changes).toBeGreaterThan(0);
    // Un año en el que alguna polity tenía otro color que a la cabeza.
    let k = -1;
    for (const [year, owner] of owners(history)) {
      const then = track.slotsAt(owner, year);
      const now = track.slotsAt(owner, years);
      if (then.some((s, p) => s !== now[p])) k = year;
    }
    expect(k).toBeGreaterThan(0);
    session.scrub(k);
    const shown = frames.at(-1);
    expect(shown?.k).toBe(k);
    expect(shown?.political).toEqual(track.slotsAt(history.frameAtIndex(k).owner, k));
    session.dispose();
  });
});
