// La suba del mar (P3.9): a quién cubre, adónde va su gente y qué pasa con lo que tenía.
import { Innovations } from '@ws/content';
import { createGridWorld, neighborsOf } from '@ws/worldgen';
import { describe, expect, it, vi } from 'vitest';
import {
  computeDerived,
  CONSOLIDATION_SYSTEMS,
  innovationBit,
  isActivePolity,
  POLITY_END_REASONS,
  popDeltaCause,
  Sim,
  type SimSystem,
  summarize,
  totalPopulation,
  yearHash,
} from './index';
import { environment } from './systems/environment';
import { demography } from './systems/demography';
import { knowledge } from './systems/knowledge';
import { production } from './systems/production';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

type Floods = readonly (readonly [number, number])[];
const YEAR = -11997;

const grid = (floods: Floods, width = 6, height = 4) =>
  createGridWorld({ seed: 1, width, height, floods });

/** Solo el mar y el ledger: nadie nace ni muere. */
function sea(floods: Floods, width = 6, height = 4, more: readonly SimSystem[] = []) {
  return Sim.create(
    grid(floods, width, height),
    {},
    { checks: true, systems: [environment, ...more, ...CONSOLIDATION_SYSTEMS] },
  );
}

/** Simula hasta que el próximo año sea `year`. */
const until = (sim: Sim, year: number) => {
  while (sim.year < year) sim.step();
};

const people = (sim: Sim, p: number) => sim.ctx.derived.provincePopulation[p] ?? 0;

describe('environment · la gente se muda', () => {
  it('en su año la provincia queda vacía y todos llegan a las vecinas, según lo que da cada una', () => {
    const sim = sea([[8, YEAR]]);
    while (sim.year < YEAR) expect(sim.step().events).toEqual([]);
    const { area, habitability } = sim.ctx.world.provinces;
    const near = [...neighborsOf(sim.ctx.world.graph, 8)];
    const before = near.map((q) => people(sim, q));
    const [moving, total] = [people(sim, 8), totalPopulation(sim.ctx.state)];
    expect(moving).toBeGreaterThan(10);

    const r = sim.step();
    expect(r.year).toBe(YEAR);
    expect(people(sim, 8)).toBe(0);
    expect(totalPopulation(sim.ctx.state)).toBeCloseTo(total, 6);
    expect(r.tally.deaths[popDeltaCause('flood')]).toBe(0);
    const room = near.map((q) => (area[q] ?? 0) * (habitability[q] ?? 0));
    const sum = room.reduce((a, b) => a + b, 0);
    near.forEach((q, i) => {
      expect(people(sim, q)).toBeCloseTo((before[i] ?? 0) + (moving * (room[i] ?? 0)) / sum, 6);
    });
    expect(r.events.map((e) => e.type)).toEqual(['sea.flooded']);
    expect(r.events[0]).toMatchObject({
      place: { kind: 'province', id: 8 },
      data: { displaced: Math.round(moving) },
    });
    // Pasa una sola vez.
    expect(sim.step().events).toEqual([]);
  });

  it('ese año no nace ni muere nadie ahí: se va la misma gente que había', () => {
    const sim = sea([[8, YEAR]], 6, 4, [production, demography]);
    until(sim, YEAR);
    const moving = people(sim, 8);
    const r = sim.step();
    expect(r.tally.births).toBeGreaterThan(0);
    expect(r.tally.transferred).toBeCloseTo(moving, 6);
    expect(r.tally.deaths[popDeltaCause('dispersal')]).toBeCloseTo(0, 6);
  });

  it('conservan su cultura', () => {
    const sim = sea([[8, YEAR]]);
    const culture = sim.ctx.derived.majorityCulture[8] ?? 0;
    const ofCulture = () => {
      const { pop } = sim.ctx.state;
      let sum = 0;
      for (const row of pop.rows())
        if (pop.column('culture')[row] === culture) sum += pop.column('size')[row] ?? 0;
      return sum;
    };
    const before = ofCulture();
    until(sim, YEAR + 1);
    expect(ofCulture()).toBeCloseTo(before, 6);
  });

  it('nadie se muda a una que se inunda el mismo año; sin vecinas secas, a la seca más cercana', () => {
    // Fila de 8: la 4 se inunda con sus dos vecinas; las secas más cercanas son la 2 y la 6.
    const sim = sea(
      [
        [3, YEAR],
        [4, YEAR],
        [5, YEAR],
      ],
      8,
      1,
    );
    const total = totalPopulation(sim.ctx.state);
    const far = [1, 7, 8].map((p) => people(sim, p));
    until(sim, YEAR + 1);
    expect([3, 4, 5].map((p) => people(sim, p))).toEqual([0, 0, 0]);
    expect(totalPopulation(sim.ctx.state)).toBeCloseTo(total, 6);
    expect([1, 7, 8].map((p) => people(sim, p))).toEqual(far);
  });

  it('sin ninguna tierra a la que llegar, se pierden y quedan contados', () => {
    const world = grid([[8, YEAR]]);
    const edges = {
      offsets: new Uint32Array(world.provinces.count + 2),
      neighbors: new Uint32Array(0),
      kind: new Uint8Array(0),
      baseCost: new Float32Array(0),
      borderLength: new Float32Array(0),
    };
    const sim = Sim.create(
      { ...world, graph: edges },
      {},
      { checks: true, systems: [environment, ...CONSOLIDATION_SYSTEMS] },
    );
    const lost = people(sim, 8);
    until(sim, YEAR);
    const r = sim.step();
    expect(r.tally.deaths[popDeltaCause('flood')]).toBeCloseTo(lost, 6);
  });

  it('lo que sabían llega con ellos y no queda nada bajo el mar', () => {
    const sim = sea([[8, YEAR]], 6, 4, [knowledge]);
    const known = sim.ctx.state.province.column('knownInnovations');
    // La primera innovación que no pide nada previo, ni costa, ni un pueblo.
    const free = Innovations.rows.findIndex(
      (r) => r.prerequisites.length === 0 && !r.requires.coastal && !r.requires.settlement,
    );
    const bit = innovationBit(Innovations.rows[free]?.key ?? '');
    until(sim, YEAR);
    known.fill(0);
    known[7] = bit;
    sim.step();
    expect(known[7]).toBe(0);
    for (const q of neighborsOf(sim.ctx.world.graph, 8))
      expect((known[q - 1] ?? 0) & bit).toBe(bit);
  });
});

describe('environment · pueblos aislados', () => {
  it('avisa cuando el agua corta el último paso, con la inundación como causa', () => {
    // Anillo de 8: la primera inundación deja una fila; la segunda separa la 2 y la 3 del resto.
    const sim = sea(
      [
        [1, YEAR],
        [4, YEAR + 1],
      ],
      8,
      1,
    );
    until(sim, YEAR);
    expect(sim.step().events.map((e) => e.type)).toEqual(['sea.flooded']);
    const apart = people(sim, 2) + people(sim, 3);
    const [flooded, isolated] = sim.step().events;
    expect(flooded?.type).toBe('sea.flooded');
    expect(isolated).toMatchObject({
      type: 'sea.isolated',
      place: { kind: 'province', id: 4 },
      causes: [{ kind: 'event', id: flooded?.id }],
      data: { provinces: 2, population: Math.round(apart) },
    });
  });

  it('una provincia del borde no aísla a nadie', () => {
    const sim = sea([[8, YEAR]]);
    while (sim.year < YEAR)
      expect(sim.step().events.map((e) => e.type)).not.toContain('sea.isolated');
  });
});

describe('environment · con la historia completa', () => {
  /** Todos conocen todo desde el principio: los estados llegan en pocos siglos. */
  function farmers(floods: Floods) {
    const sim = Sim.create(grid(floods, 12, 6), {}, { invariants: true });
    sim.ctx.state.province.column('knownInnovations').fill(2 ** Innovations.rows.length - 1);
    return sim;
  }

  /**
   * El primer año en que hay un estado con tres o más provincias y otro con una sola. `second`: la
   * más poblada del grande después de su capital.
   */
  function scout() {
    const sim = farmers([]);
    while (sim.year < 0) {
      sim.step();
      const { polity, settlement } = sim.ctx.state;
      const start = sim.ctx.derived.polityProvincesStart;
      const settled = new Set([...settlement.rows()].map((r) => settlement.column('province')[r]));
      const active = [...polity.entries()]
        .filter(([, rec]) => rec.ended === 0 && settled.has(rec.capital))
        .map(([id, rec]) => ({
          id,
          capital: rec.capital,
          size: (start[id + 1] ?? 0) - (start[id] ?? 0),
        }));
      const large = active.find((s) => s.size > 2);
      const small = active.find((s) => s.size === 1);
      if (!large || !small) continue;
      const owner = sim.ctx.state.province.column('owner');
      const [second = 0] = Array.from(owner.subarray(0, sim.ctx.world.provinces.count))
        .map((o, i) => (o === large.id && i + 1 !== large.capital ? i + 1 : 0))
        .filter((p) => p !== 0)
        .sort((a, b) => people(sim, b) - people(sim, a));
      return { year: sim.year, large, small, second };
    }
    return expect.fail('no hubo estados de los dos tamaños');
  }

  it('el asentamiento desaparece, la capital se muda y un estado sin más tierra termina', () => {
    const { year, large, small, second } = scout();
    const sim = farmers([
      [large.capital, year],
      [small.capital, year],
      [second, year],
    ]);
    until(sim, year);
    const r = sim.step();
    const at = (type: string) => r.events.filter((e) => e.type === type).map((e) => e.place?.id);
    const all = [large.capital, small.capital, second].sort((a, b) => a - b);
    expect(at('sea.flooded')).toEqual(all);
    for (const p of [large.capital, small.capital]) expect(at('settlement.abandoned')).toContain(p);
    const { polity, province, settlement } = sim.ctx.state;
    const owner = province.column('owner');
    expect(all.map((p) => owner[p - 1])).toEqual([0, 0, 0]);
    for (const row of settlement.rows())
      expect(all).not.toContain(settlement.column('province')[row]);
    const capital = polity.get(large.id)?.capital ?? 0;
    expect(all).not.toContain(capital);
    expect(isActivePolity(sim.ctx.state, large.id)).toBe(true);

    const after = sim.step();
    expect(owner[capital - 1]).toBe(large.id);
    const ended = after.events.filter((e) => e.type === 'polity.collapsed');
    expect(ended.map((e) => e.actors[0]?.id)).toContain(small.id);
    expect(POLITY_END_REASONS[polity.get(small.id)?.endReason ?? 0]).toBe('flooded');
    // La parte con dueño se cuenta sobre la tierra en seco.
    const count = sim.ctx.world.provinces.count;
    const owned = owner.subarray(0, count).filter((o) => o !== 0).length;
    expect(summarize(sim.ctx, sim.year).ownedShare).toBeCloseTo(owned / (count - all.length), 10);
    // Bajo el mar no vuelve a pasar nada.
    for (let i = 0; i < 300; i++) sim.step();
    expect(all.map((p) => people(sim, p))).toEqual([0, 0, 0]);
    expect(all.map((p) => province.column('cropShare')[p - 1])).toEqual([0, 0, 0]);
  });

  it('guardar y cargar justo antes de una inundación no cambia nada', () => {
    const world = grid([
      [8, YEAR],
      [9, YEAR + 20],
    ]);
    const a = Sim.create(world);
    until(a, YEAR);
    const b = Sim.load(world, a.snapshot());
    for (let i = 0; i < 40; i++) expect(yearHash(b, b.step())).toBe(yearHash(a, a.step()));
  });

  it('una corrida que empieza después encuentra la provincia ya cubierta', () => {
    const sim = Sim.create(grid([[8, YEAR]]), { startYear: YEAR + 100 }, { checks: true });
    expect(people(sim, 8)).toBe(0);
    expect(sim.ctx.state.province.column('submerged')[7]).toBe(1);
    for (let i = 0; i < 5; i++) {
      expect(sim.step().events.map((e) => e.type)).not.toContain('sea.flooded');
    }
    expect(computeDerived(sim.ctx.state, sim.ctx.world).provincePopulation[8]).toBe(0);
  });
});
