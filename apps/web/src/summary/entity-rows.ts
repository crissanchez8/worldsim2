// Filas de las listas del resumen: todo lo que existió hasta la fecha (nunca después, D49).
import { NO_LEVEL } from '@ws/history';
import { formatNumber, formatYear } from '@ws/i18n';
import type { i18n as I18n, TFunction } from 'i18next';
import { levelName, outcomeName } from '../entity/entity-facts';
import { formatPersons } from '../entity/format';
import { entityName } from '../live/event-text';
import type { LiveSession } from '../live/live-session';
import type { EntityKind, EntityRef } from '../worker/sim-protocol';

export const LISTS = ['polity', 'settlement', 'culture', 'person', 'war'] as const;
export type ListKind = (typeof LISTS)[number];

export interface Cell {
  readonly text: string;
  readonly sort: number | string;
  /** Si la celda nombra una entidad, enlaza a su ficha. */
  readonly ref?: EntityRef;
}

export interface ListColumn {
  /** Clave de `ui.column.*`. */
  readonly key: string;
  readonly kind?: 'number' | 'date';
}

export interface EntityRowsResult {
  readonly columns: readonly ListColumn[];
  /** Columna por la que arranca ordenada, de mayor a menor: primero lo más grande o reciente. */
  readonly sort: string;
  readonly rows: readonly { readonly key: string; readonly cells: readonly Cell[] }[];
}

const date = (key: string): ListColumn => ({ key, kind: 'date' });
const number = (key: string): ListColumn => ({ key, kind: 'number' });

const COLUMNS: Readonly<Record<ListKind, readonly ListColumn[]>> = {
  polity: [
    { key: 'name' },
    date('founded'),
    date('ended'),
    number('provinces'),
    number('population'),
    { key: 'capital' },
  ],
  settlement: [{ key: 'name' }, { key: 'province' }, date('founded'), { key: 'level' }],
  culture: [{ key: 'name' }, { key: 'language' }, date('founded'), number('majority')],
  person: [{ key: 'name' }, date('born'), date('died'), { key: 'ruled' }],
  war: [
    { key: 'name' },
    { key: 'attacker' },
    { key: 'defender' },
    date('started'),
    date('ended'),
    { key: 'outcome' },
  ],
};
const SORT: Readonly<Record<ListKind, string>> = {
  polity: 'population',
  settlement: 'level',
  culture: 'majority',
  person: 'born',
  war: 'started',
};

/** Cuántas entidades de cada lista existían o habían existido en `year`. */
export function countLists(session: LiveSession, year: number): Record<ListKind, number> {
  const r = session.registry;
  const starts = <T>(map: ReadonlyMap<number, T>, start: (record: T) => number) => {
    let n = 0;
    for (const record of map.values()) if (start(record) <= year) n++;
    return n;
  };
  return {
    polity: starts(r.polities, (x) => x.founded),
    settlement: starts(r.settlements, (x) => x.founded),
    culture: starts(r.cultures, (x) => x.founded),
    person: starts(r.persons, (x) => x.born),
    war: starts(r.wars, (x) => x.started),
  };
}

export function entityRows(
  list: ListKind,
  session: LiveSession,
  k: number,
  t: TFunction,
  i18n: I18n,
): EntityRowsResult {
  const { registry, history } = session;
  const base = { columns: COLUMNS[list], sort: SORT[list] };
  if (!history) return { ...base, rows: [] };
  const year = session.yearAt(k);
  const frame = history.frameAtIndex(k);
  const none = t('ui.inspector.none');
  const linked = (kind: EntityKind, id: number): Cell => {
    if (id === 0) return { text: none, sort: '' };
    const text = entityName(t, registry, { kind, id });
    return { text, sort: text, ref: { kind, id } };
  };
  const yearCell = (v: number): Cell => ({ text: formatYear(i18n, v), sort: v });
  const endCell = (v: number): Cell =>
    v !== 0 && v <= year ? yearCell(v) : { text: none, sort: Infinity };
  const numberCell = (v: number): Cell => ({ text: formatNumber(i18n, v), sort: v });
  const rows: { key: string; cells: Cell[] }[] = [];
  const add = (id: number, cells: Cell[]) => {
    rows.push({ key: String(id), cells });
  };

  switch (list) {
    case 'polity': {
      const series = k > 0 ? history.seriesAt(year) : null;
      const provinces = new Map<number, number>();
      const population = new Map<number, number>();
      for (let p = 1; p < frame.owner.length; p++) {
        const o = frame.owner[p] ?? 0;
        if (o === 0) continue;
        provinces.set(o, (provinces.get(o) ?? 0) + 1);
        population.set(o, (population.get(o) ?? 0) + (series?.population[p] ?? 0));
      }
      for (const [id, r] of registry.polities) {
        if (r.founded > year) continue;
        const people = population.get(id) ?? 0;
        add(id, [
          linked('polity', id),
          yearCell(r.founded),
          endCell(r.ended),
          numberCell(provinces.get(id) ?? 0),
          { text: formatPersons(i18n, people), sort: people },
          linked('province', frame.capitals.get(id) ?? 0),
        ]);
      }
      break;
    }
    case 'settlement':
      for (const [id, r] of registry.settlements) {
        if (r.founded > year) continue;
        const level = frame.level[r.province] ?? NO_LEVEL;
        add(id, [
          linked('settlement', id),
          linked('province', r.province),
          yearCell(r.founded),
          level === NO_LEVEL
            ? { text: none, sort: -1 }
            : { text: levelName(t, level), sort: level },
        ]);
      }
      break;
    case 'culture': {
      const majority = new Map<number, number>();
      for (const c of frame.culture) if (c !== 0) majority.set(c, (majority.get(c) ?? 0) + 1);
      for (const [id, r] of registry.cultures) {
        if (r.founded > year) continue;
        const language = registry.languages.get(r.language)?.name ?? none;
        add(id, [
          linked('culture', id),
          { text: language, sort: language },
          yearCell(r.founded),
          numberCell(majority.get(id) ?? 0),
        ]);
      }
      break;
    }
    case 'person':
      for (const [id, r] of registry.persons) {
        if (r.born > year) continue;
        const ruled = session.rulers
          .ruledBy(id)
          .filter((p) => session.rulers.reignsUntil(p, k).some((x) => x.person === id))
          .map((p) => entityName(t, registry, { kind: 'polity', id: p }));
        const text = ruled.length > 0 ? ruled.join(', ') : none;
        add(id, [
          linked('person', id),
          yearCell(r.born),
          endCell(r.died),
          { text, sort: ruled.length > 0 ? text : '' },
        ]);
      }
      break;
    case 'war':
      for (const [id, r] of registry.wars) {
        if (r.started > year) continue;
        const ended = r.ended !== 0 && r.ended <= year;
        const outcome = outcomeName(t, r.outcome, ended);
        add(id, [
          linked('war', id),
          linked('polity', r.attacker),
          linked('polity', r.defender),
          yearCell(r.started),
          endCell(r.ended),
          { text: outcome, sort: outcome },
        ]);
      }
      break;
  }
  return { ...base, rows };
}
