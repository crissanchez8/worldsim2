// Reglas del coloreo político (D63) sobre grafos chicos armados a mano. Cada caso hace observable
// una sola regla: si la regla se afloja, el caso falla (validado con mutaciones, L-004).
import { describe, expect, it } from 'vitest';
import { clashMatrix } from './clash';
import { PoliticalColoring, type ProvinceGraphInput } from './coloring';
import { NO_SLOT } from './slot';
import { clashesNow, graphOf, STRAIT } from './test-support';

/** Coloreo con K slots, pares extra en choque y semillas por polity (por defecto, el id). */
function make(
  graph: ProvinceGraphInput,
  k: number,
  seeds: Readonly<Record<number, number>>,
  pairs: readonly [number, number][] = [],
) {
  const clash = clashMatrix(k, pairs);
  const owner = new Uint32Array(graph.count + 1);
  const coloring = new PoliticalColoring({ graph, clash, seedOf: (id) => seeds[id] ?? id });
  /** Avanza un año con los cambios (provincia, dueño) en ese orden. */
  const step = (...changes: [number, number][]) => {
    for (const [p, o] of changes) owner[p] = o;
    coloring.advance(changes.flat());
    expect(clashesNow(coloring, graph, owner, clash)).toEqual([]);
  };
  return { coloring, owner, clash, step };
}

/** Camino 1 – 2 – … – n (aristas de tierra). */
function path(n: number): ProvinceGraphInput {
  return graphOf(
    n,
    Array.from({ length: n - 1 }, (_, i): [number, number] => [i + 1, i + 2]),
  );
}

describe('coloreo político · nacimiento', () => {
  it('toma el slot preferido (colorSeed mod K) si está libre, con semillas u32 grandes', () => {
    const { coloring, step } = make(path(3), 4, { 7: 4002, 9: 0xffff_fffe, 11: 0xffff_ffff });
    step([1, 7], [3, 9]);
    expect(coloring.currentSlot(7)).toBe(2); // 4002 mod 4
    expect(coloring.currentSlot(9)).toBe(2); // (2^32 − 2) mod 4: no son vecinas
    step([2, 11]);
    // 2^32 − 1 ≡ 3 (mod 4): vecina de las dos (slot 2), su preferido está libre.
    expect(coloring.currentSlot(11)).toBe(3);
  });

  it('si el preferido choca, toma el primero libre en orden cíclico desde el preferido', () => {
    // Estrella: 1 en el centro; 2, 3 y 4 no se tocan entre sí.
    const star = graphOf(4, [
      [1, 2],
      [1, 3],
      [1, 4],
    ]);
    // Vecinos en 2 y 0; preferido 2 → 3 (en orden 0..K−1 sería 1).
    const a = make(star, 4, { 1: 2, 2: 0, 9: 2 });
    a.step([2, 1], [3, 2]);
    a.step([1, 9]);
    expect(a.coloring.currentSlot(9)).toBe(3);
    // Vecinos en 3 y 0; preferido 3 → da la vuelta: 0 está ocupado → 1.
    const b = make(star, 4, { 1: 3, 2: 0, 9: 3 });
    b.step([2, 1], [3, 2]);
    b.step([1, 9]);
    expect(b.coloring.currentSlot(9)).toBe(1);
  });

  it('al nacer se adapta la que nace, aunque sea más grande que su vecina', () => {
    // A (id 5, 1 provincia, slot 1); X (id 1) nace con 3 provincias y el mismo preferido.
    const { coloring, step } = make(path(4), 4, { 5: 1, 1: 1 });
    step([1, 5]);
    step([2, 1], [3, 1], [4, 1]);
    expect(coloring.currentSlot(5)).toBe(1);
    expect(coloring.currentSlot(1)).toBe(2);
    expect(coloring.changesOf(5)).toBe(0);
  });

  it('los nacimientos del mismo año van por id: el mayor ve el slot del menor', () => {
    const { coloring, step } = make(path(2), 4, { 4: 1, 6: 1 });
    step([2, 6], [1, 4]);
    expect(coloring.currentSlot(4)).toBe(1);
    expect(coloring.currentSlot(6)).toBe(2);
  });
});

describe('coloreo político · choques por expansión', () => {
  it('cambia la polity con menos provincias, sea o no la que se expandió', () => {
    // A (id 1) y B (id 2) con el mismo preferido, separadas por la provincia 3.
    const grows = make(path(5), 4, { 1: 2, 2: 2 });
    grows.step([1, 1], [2, 1], [4, 2], [5, 2]);
    expect(grows.coloring.currentSlot(1)).toBe(2);
    expect(grows.coloring.currentSlot(2)).toBe(2);
    grows.step([3, 2]); // B se expande: B 3 provincias, A 2 → cambia A
    expect(grows.coloring.currentSlot(2)).toBe(2);
    expect(grows.coloring.currentSlot(1)).toBe(3);
    expect(grows.coloring.changesOf(1)).toBe(1);
    expect(grows.coloring.changesOf(2)).toBe(0);

    const meets = make(path(5), 4, { 1: 2, 2: 2 });
    meets.step([1, 1], [4, 2], [5, 2]);
    meets.step([2, 1], [3, 1]); // A se expande hasta tocar a B: A 3, B 2 → cambia B
    expect(meets.coloring.currentSlot(1)).toBe(2);
    expect(meets.coloring.currentSlot(2)).toBe(3);
  });

  it('con las mismas provincias cambia la de id mayor', () => {
    const { coloring, step } = make(path(4), 4, { 3: 1, 8: 1 });
    step([1, 3], [3, 8], [4, 8]);
    step([2, 3]); // 2 contra 2
    expect(coloring.currentSlot(3)).toBe(1);
    expect(coloring.currentSlot(8)).toBe(2);
  });

  it('el que cambia vuelve a su preferido si está libre', () => {
    // C (id 5) nace al lado de A con el mismo preferido y queda en el siguiente; cuando A muere y
    // B (con el slot que C tiene) lo toca, C cambia y vuelve a su preferido.
    const { coloring, step } = make(path(5), 4, { 1: 0, 5: 0, 7: 1 });
    step([1, 1]);
    step([2, 5]);
    expect(coloring.currentSlot(5)).toBe(1);
    step([1, 0], [4, 7], [5, 7]); // muere A; nace B con slot 1, sin tocar a C
    expect(coloring.currentSlot(7)).toBe(1);
    step([3, 7]); // B (3) toca a C (1): cambia C, al primer libre desde su preferido 0
    expect(coloring.currentSlot(5)).toBe(0);
  });

  it('los estrechos no hacen vecinas a dos polities', () => {
    const strait = make(graphOf(2, [[1, 2, STRAIT]]), 4, { 1: 3, 2: 3 });
    strait.step([1, 1], [2, 2]);
    expect(strait.coloring.currentSlot(2)).toBe(3);
    const land = make(graphOf(2, [[1, 2]]), 4, { 1: 3, 2: 3 });
    land.step([1, 1], [2, 2]);
    expect(land.coloring.currentSlot(2)).toBe(0);
  });

  it('los pares en choque fuera de la diagonal cuentan como el mismo color', () => {
    const plain = make(path(2), 4, { 1: 0, 2: 1 });
    plain.step([1, 1]);
    plain.step([2, 2]);
    expect(plain.coloring.currentSlot(2)).toBe(1);
    const similar = make(path(2), 4, { 1: 0, 2: 1 }, [[0, 1]]);
    similar.step([1, 1]);
    similar.step([2, 2]);
    expect(similar.coloring.currentSlot(2)).toBe(2);
    // Por expansión: A (0) y B (1) se tocan y chocan por la matriz; cambia B, la más chica.
    const meet = make(path(4), 4, { 1: 0, 2: 1 }, [[0, 1]]);
    meet.step([1, 1], [4, 2]);
    expect(meet.coloring.currentSlot(2)).toBe(1);
    meet.step([2, 1], [3, 1]);
    expect(meet.coloring.currentSlot(1)).toBe(0);
    expect(meet.coloring.currentSlot(2)).toBe(2);
  });
});

describe('coloreo político · sin slot libre', () => {
  /**
   * Estrella con centro 1 y hojas 2, 3, 4 (que no se tocan). A (id 1, 3 provincias, slot 0),
   * B (id 2, 1 provincia, slot 1) y C (id 3, 2 provincias, slot 2) rodean al centro; con K = 3
   * no queda slot libre para X (id 9) al nacer.
   */
  function star(sameYear: boolean) {
    const graph = graphOf(7, [
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 5],
      [2, 6],
      [4, 7],
    ]);
    const t = make(graph, 3, { 1: 0, 2: 1, 3: 2, 9: 0 });
    t.step(
      [2, 1],
      [5, 1],
      [6, 1],
      [4, 3],
      [7, 3],
      ...(sameYear ? [] : [[3, 2] as [number, number]]),
    );
    if (sameYear) t.step([3, 2], [1, 9]);
    else t.step([1, 9]);
    return t;
  }

  it('recolorea al vecino más chico (B) y deja al resto como estaba', () => {
    const { coloring } = star(false);
    expect(coloring.currentSlot(9)).toBe(1); // el slot de B, el vecino más chico
    expect(coloring.currentSlot(2)).toBe(2); // B pasa a su primer libre
    expect(coloring.currentSlot(1)).toBe(0);
    expect(coloring.currentSlot(3)).toBe(2);
    expect(coloring.changesOf(2)).toBe(1);
    expect(coloring.stats()).toMatchObject({ fallbacks: 1, unresolved: 0 });
  });

  it('dos cambios en el mismo año cuentan como uno (o ninguno, si nació ese año)', () => {
    const { coloring } = star(true);
    expect(coloring.currentSlot(9)).toBe(1);
    expect(coloring.currentSlot(2)).toBe(2);
    expect(coloring.changesOf(2)).toBe(0);
    expect(coloring.slotAt(2, 2)).toBe(2);
  });

  it('si ni recoloreando se puede, el choque queda pendiente y se resuelve cuando se libera un slot', () => {
    // Triángulo con K = 2: la tercera polity no tiene cómo.
    const graph = graphOf(3, [
      [1, 2],
      [2, 3],
      [1, 3],
    ]);
    const clash = clashMatrix(2, []);
    const owner = new Uint32Array(4);
    const coloring = new PoliticalColoring({ graph, clash, seedOf: () => 0 });
    const step = (...changes: [number, number][]) => {
      for (const [p, o] of changes) owner[p] = o;
      coloring.advance(changes.flat());
    };
    step([1, 1], [2, 2]);
    step([3, 3]);
    expect(coloring.stats().unresolved).toBe(1);
    expect(clashesNow(coloring, graph, owner, clash)).toEqual([[1, 3]]);
    step([2, 0]); // muere B: el choque pendiente (A, C) se reintenta y C (id mayor) cambia
    expect(clashesNow(coloring, graph, owner, clash)).toEqual([]);
    expect(coloring.currentSlot(1)).toBe(0);
    expect(coloring.currentSlot(3)).toBe(1);
    expect(coloring.stats().unresolved).toBe(1);
  });
});

describe('coloreo político · historia y consultas', () => {
  it('slotAt da el slot de cada año y NO_SLOT antes de nacer', () => {
    const { coloring, owner, step } = make(path(3), 4, { 1: 1, 2: 1 });
    step([1, 1]);
    step([3, 2]);
    const atTwo = owner.slice();
    step([2, 2]); // B (2) toca a A (1): cambia A
    expect(coloring.step).toBe(3);
    expect([0, 1, 2, 3, 99].map((k) => coloring.slotAt(1, k))).toEqual([NO_SLOT, 1, 1, 2, 2]);
    expect([1, 2, 3].map((k) => coloring.slotAt(2, k))).toEqual([NO_SLOT, 1, 1]);
    expect(coloring.slotAt(42, 3)).toBe(NO_SLOT);
    expect([...coloring.provinceSlots(atTwo, 2)]).toEqual([NO_SLOT, 1, NO_SLOT, 1]);
    expect([...coloring.provinceSlots(owner, 3)]).toEqual([NO_SLOT, 2, 1, 1]);
    expect(coloring.colored()).toEqual([1, 2]);
    // La huella cambia con cualquier cambio del registro (acá, el año del cambio de A).
    const other = make(path(3), 4, { 1: 1, 2: 1 });
    other.step([1, 1]);
    other.step([3, 2], [2, 2]);
    expect(other.coloring.fingerprint()).toMatch(/^[0-9a-f]{8}$/);
    expect(other.coloring.fingerprint()).not.toBe(coloring.fingerprint());
    expect(coloring.stats()).toEqual({
      step: 3,
      polities: 2,
      changed: 1,
      changes: 1,
      maxChanges: 1,
      fallbacks: 0,
      unresolved: 0,
    });
  });

  it('una polity que vuelve a tener provincias prefiere el slot que tenía', () => {
    const { coloring, step } = make(path(2), 4, { 1: 3, 2: 3 });
    step([2, 2]);
    step([1, 1]); // A nace al lado de B (3): queda en 0
    expect(coloring.currentSlot(1)).toBe(0);
    step([1, 0]); // muere A
    expect(coloring.currentSlot(1)).toBe(NO_SLOT);
    step([2, 0]); // muere B
    step([1, 1]); // vuelve A: su 0 está libre (y su preferido 3 también)
    expect(coloring.currentSlot(1)).toBe(0);
    expect(coloring.changesOf(1)).toBe(0);
  });

  it('quedarse sin provincias a mitad de año no es morir: el orden de los cambios no importa', () => {
    // A (id 5) tenía la 1; en el año pierde la 1, gana la 2 y nace B (id 2) en la 3, al lado.
    for (const reverse of [false, true]) {
      const { coloring, step } = make(path(3), 4, { 5: 1, 2: 1 });
      step([1, 5]);
      const changes: [number, number][] = [
        [1, 0],
        [2, 5],
        [3, 2],
      ];
      step(...(reverse ? changes.reverse() : changes));
      expect(coloring.currentSlot(5)).toBe(1);
      expect(coloring.currentSlot(2)).toBe(2);
      expect(coloring.changesOf(5)).toBe(0);
    }
  });

  it('advanceOwners equivale a advance con los cambios', () => {
    const graph = path(4);
    const clash = clashMatrix(3, []);
    const a = new PoliticalColoring({ graph, clash, seedOf: (id) => id * 7 });
    const b = new PoliticalColoring({ graph, clash, seedOf: (id) => id * 7 });
    const years = [
      [0, 1, 0, 2, 0],
      [0, 1, 1, 2, 2],
      [0, 3, 1, 1, 2],
    ];
    let prev = [0, 0, 0, 0, 0];
    for (const owner of years) {
      a.advanceOwners(owner);
      const changes: number[] = [];
      for (let p = 1; p <= 4; p++) if (owner[p] !== prev[p]) changes.push(p, owner[p] ?? 0);
      b.advance(changes);
      prev = owner;
    }
    for (const id of [1, 2, 3]) {
      for (let k = 0; k <= 3; k++) expect(a.slotAt(id, k)).toBe(b.slotAt(id, k));
    }
    expect(a.stats()).toEqual(b.stats());
  });

  it('acepta dueños iniciales (k = 0)', () => {
    const graph = path(3);
    const clash = clashMatrix(4, []);
    const coloring = new PoliticalColoring({
      graph,
      clash,
      seedOf: () => 2,
      initialOwner: [0, 1, 2, 0],
    });
    expect(coloring.step).toBe(0);
    expect(coloring.slotAt(1, 0)).toBe(2);
    expect(coloring.slotAt(2, 0)).toBe(3);
  });
});

describe('coloreo político · validación', () => {
  const graph = path(3);
  const clash = clashMatrix(4, []);

  it('rechaza provincias, dueños y semillas fuera de rango', () => {
    const c = new PoliticalColoring({ graph, clash, seedOf: (id) => (id === 9 ? -1 : id) });
    expect(() => {
      c.advance([0, 1]);
    }).toThrow(/provincia 0/);
    expect(() => {
      c.advance([4, 1]);
    }).toThrow(/provincia 4/);
    expect(() => {
      c.advance([1, 1.5]);
    }).toThrow(/dueño/);
    expect(() => {
      c.advance([1, 9]);
    }).toThrow(/semilla de la polity 9/);
  });

  it('rechaza matrices de choque inválidas y aristas a sí misma', () => {
    expect(() => clashMatrix(1, [])).toThrow(/K = 1/);
    expect(() => clashMatrix(4, [[0, 4]])).toThrow(/fuera de rango/);
    const asymmetric = clashMatrix(3, []);
    asymmetric.cells[1] = 1;
    expect(() => new PoliticalColoring({ graph, clash: asymmetric, seedOf: () => 0 })).toThrow(
      /no simétrica/,
    );
    const noDiagonal = clashMatrix(3, []);
    noDiagonal.cells[4] = 0;
    expect(() => new PoliticalColoring({ graph, clash: noDiagonal, seedOf: () => 0 })).toThrow(
      /no choca consigo/,
    );
    const loop: ProvinceGraphInput = {
      ...graphOf(2, []),
      offsets: [0, 0, 1, 1],
      neighbors: [1],
      kind: [0],
    };
    expect(() => new PoliticalColoring({ graph: loop, clash, seedOf: () => 0 })).toThrow(
      /arista 1–1/,
    );
  });
});
