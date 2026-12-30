// El color político de la vista sobre un mundo de grilla con dueños sintéticos (los mundos de
// grilla no forman polities solos): sin choques en ningún año, todo dueño con color, la lectura de
// los deltas igual a la del espejo, y en vivo por lotes = de una vez (archivo o link).
import { History, type HistoryData } from '@ws/history';
import { NO_SLOT, POLITICAL_PALETTE } from '@ws/ui/political';
import { createGridWorld } from '@ws/worldgen';
import { describe, expect, it, vi } from 'vitest';
import { PoliticalTrack } from './political';
import { lcg, syntheticHistory } from './political-fixture';

// 1500 años verificados uno por uno: holgado bajo `pnpm check` (L-017).
vi.setConfig({ testTimeout: 60_000 });

const K = POLITICAL_PALETTE.colors.length;

const world = createGridWorld({ seed: 11, width: 24, height: 12 });
const YEARS = 1500;
const h = syntheticHistory(world, YEARS, 7);

function trackOf(data: HistoryData, seeds: Uint32Array): PoliticalTrack {
  const history = History.fromData(world, data);
  const track = new PoliticalTrack(world, history);
  track.addSeeds(seeds);
  track.sync(history);
  return track;
}

describe('color político de la vista', () => {
  it('la historia de prueba tiene polities que se tocan, nacen y mueren', () => {
    expect(h.polities).toBeGreaterThan(30);
    const report = trackOf(h.data, h.seeds).report();
    expect(report.polities).toBe(h.polities);
    expect(report.changes).toBeGreaterThan(0); // hubo choques por expansión que resolver
    const alive = (k: number) => new Set(h.owners[k]).size - 1;
    expect(alive(YEARS)).toBeLessThan(h.polities); // y algunas murieron
  });

  it('ningún año tiene vecinos por tierra en choque, y todo dueño tiene color', () => {
    const track = trackOf(h.data, h.seeds);
    expect(track.step).toBe(YEARS);
    const mirror = History.fromData(world, h.data);
    for (let k = 0; k <= YEARS; k++) {
      const owner = h.owners[k] ?? new Uint32Array(0);
      // La sección de dueños del delta se lee igual que el espejo (`applyDelta`).
      expect(mirror.frameAtIndex(k).owner).toEqual(owner);
      expect(track.clashesAt(owner, k)).toBe(0);
      const slots = track.slotsAt(owner, k);
      let wrong = 0;
      for (let p = 1; p <= world.provinces.count; p++) {
        const slot = slots[p] ?? NO_SLOT;
        if ((owner[p] ?? 0) === 0 ? slot !== NO_SLOT : slot >= K) wrong++;
      }
      expect(wrong).toBe(0);
    }
    expect(track.report()).toMatchObject({ missingSeeds: 0, unresolved: 0 });
  });

  it('en vivo por lotes da lo mismo que de una vez (archivo cargado o link)', () => {
    const whole = trackOf(h.data, h.seeds);
    // El espejo crece por lotes de tamaños distintos y las semillas llegan con su lote.
    const live = History.fromData(world, { ...h.data, deltas: [] });
    const track = new PoliticalTrack(world, live);
    const rand = lcg(3);
    /** Lo que mostraba el mapa en la cabeza de cada lote (hacia adelante). */
    const forward = new Map<number, Uint8Array>();
    let k = 0;
    while (k < YEARS) {
      const size = 1 + Math.floor(rand() * 40);
      for (let i = 0; i < size && k < YEARS; i++)
        live.data.deltas.push(h.data.deltas[k++] ?? new Uint32Array(1));
      track.addSeeds(h.seeds);
      track.sync(live);
      expect(track.step).toBe(k);
      forward.set(k, track.slotsAt(h.owners[k] ?? new Uint32Array(0), k));
    }
    for (let year = 0; year <= YEARS; year++) {
      const owner = h.owners[year] ?? new Uint32Array(0);
      expect(track.slotsAt(owner, year)).toEqual(whole.slotsAt(owner, year));
    }
    // Rebobinar a la cabeza de un lote viejo = lo que se vio en ese momento.
    let rewound = 0;
    for (const [year, seen] of forward) {
      const now = track.slotsAt(h.owners[year] ?? new Uint32Array(0), year);
      for (let p = 0; p < now.length; p++) if (now[p] !== seen[p]) rewound++;
    }
    expect(rewound).toBe(0);
    expect(track.report().changes).toBe(whole.report().changes);
  });

  it('el verificador cuenta los choques: con una paleta en la que todo choca, hay', () => {
    const history = History.fromData(world, h.data);
    const all = new PoliticalTrack(world, history, {
      colors: ['#000000', '#ffffff'],
      over: { land: '#ffffff', opacity: 1 },
      thresholdDeltaE2000: 10,
      clashPairs: [[0, 1]],
    });
    all.addSeeds(h.seeds);
    all.sync(history);
    let clashes = 0;
    for (let k = 0; k <= YEARS; k++) clashes += all.clashesAt(h.owners[k] ?? new Uint32Array(0), k);
    expect(clashes).toBeGreaterThan(0);
    expect(all.report().unresolved).toBeGreaterThan(0);
  });

  it('sin vecinos, cada polity toma colorSeed mod K; sin semilla (otra versión), su id', () => {
    const track = trackOf(h.data, h.seeds);
    const first = h.owners.findIndex((o) => o.some((x) => x !== 0));
    const owner = h.owners[first] ?? new Uint32Array(0);
    const p = owner.findIndex((x) => x !== 0);
    const id = owner[p] ?? 0;
    const seed = h.seedOf.get(id) ?? -1;
    expect(track.slotsAt(owner, first)[p]).toBe(seed % K);
    const old = trackOf(h.data, new Uint32Array(0));
    expect(old.slotsAt(owner, first)[p]).toBe(id % K);
    expect(old.report().missingSeeds).toBe(h.polities);
  });
});
