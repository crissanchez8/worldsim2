// Datos de una entidad a una fecha (P1.6, D50): salen al instante del espejo de la historia y del
// registro. Nada posterior a la fecha (D49). Los usan el inspector, la ficha y la tarjeta que
// aparece sobre un enlace.
import { Innovations, SettlementLevels } from '@ws/content';
import { NO_LEVEL } from '@ws/history';
import { formatNumber, formatYear } from '@ws/i18n';
import { POLITY_END_REASONS, WAR_OUTCOMES } from '@ws/sim';
import { InlineList } from '@ws/ui/components';
import type { i18n as I18n, TFunction } from 'i18next';
import type { ReactNode } from 'react';
import type { LiveSession } from '../live/live-session';
import { isSubmerged } from '../map/colors';
import type { EntityKind, EntityRef } from '../worker/sim-protocol';
import type { FactRow } from './fact-row';
import { formatPercent, formatPersons } from './format';
import { landRows } from './land-facts';

export interface EntityFacts {
  readonly rows: readonly FactRow[];
  /** Situación a la fecha ("activo", "en curso"). */
  readonly status?: string;
}

export interface FactsInput {
  readonly t: TFunction;
  readonly i18n: I18n;
  readonly session: LiveSession;
  readonly k: number;
  /** Cómo se nombra a otra entidad: enlace en una ficha, texto en la tarjeta. */
  readonly link: (ref: EntityRef) => ReactNode;
}

/** Los datos de cada tipo que van en la tarjeta de un enlace (hasta tres a la vez). */
export const PREVIEW_ROWS: Readonly<Record<EntityKind, readonly string[]>> = {
  province: ['owner', 'settlement', 'population'],
  settlement: ['province', 'level', 'founded'],
  polity: ['capital', 'population', 'ruler'],
  person: ['born', 'died', 'age', 'rules', 'ruled'],
  culture: ['language', 'founded', 'provinces'],
  war: ['started', 'ended', 'outcome'],
};

export function levelName(t: TFunction, level: number): string {
  return t(
    `content.settlementLevel.${SettlementLevels.rows[level]?.key ?? 'village'}` as 'content.settlementLevel.village',
  );
}

export function outcomeName(t: TFunction, outcome: number, ended: boolean): string {
  return t(
    `ui.outcome.${ended ? (WAR_OUTCOMES[outcome] ?? 'ongoing') : 'ongoing'}` as 'ui.outcome.ongoing',
  );
}

/** Asentamiento de una provincia al año dado (0 = ninguno). */
export function settlementOf(session: LiveSession, province: number, year: number): number {
  for (const [id, s] of session.registry.settlements)
    if (s.province === province && s.founded <= year) return id;
  return 0;
}

/** null = todavía no existe a esa fecha. */
export function entityFacts(entity: EntityRef, input: FactsInput): EntityFacts | null {
  const { t, i18n, session, k, link } = input;
  const { history, registry } = session;
  if (!history) return null;
  const { id } = entity;
  const year = session.yearAt(k);
  const y = (value: number) => formatYear(i18n, value);
  const none = t('ui.inspector.none');
  const frame = history.frameAtIndex(k);
  const linkOr = (ref: EntityRef, empty: string = none) => (ref.id === 0 ? empty : link(ref));
  const { floodYear } = session.world.provinces;
  const underwater = (province: number) => isSubmerged(floodYear, province, year);
  const underwaterSince = (province: number) =>
    t('ui.inspector.underwater', { year: y(floodYear[province] ?? 0) });
  const series = () => (k > 0 ? history.seriesAt(year) : null);

  switch (entity.kind) {
    case 'province': {
      const land = landRows(t, i18n, session.world, id);
      if (underwater(id)) return { status: underwaterSince(id), rows: land };
      const level = frame.level[id] ?? NO_LEVEL;
      const settlement = level === NO_LEVEL ? 0 : settlementOf(session, id, year);
      const bits = frame.innovations[id] ?? 0;
      const known = Innovations.rows.filter((_, i) => (bits & (1 << i)) !== 0);
      const s = series();
      return {
        rows: [
          {
            key: 'owner',
            value: linkOr({ kind: 'polity', id: frame.owner[id] ?? 0 }, t('live.entity.none')),
          },
          {
            key: 'settlement',
            value: linkOr({ kind: 'settlement', id: settlement }),
            ...(settlement !== 0 && { note: levelName(t, level) }),
          },
          {
            key: 'population',
            value: formatPersons(i18n, s?.population[id] ?? 0),
            note: t('ui.inspector.urban', { pct: formatPercent(i18n, s?.urban[id] ?? 0) }),
          },
          {
            key: 'majorityCulture',
            value: linkOr({ kind: 'culture', id: frame.culture[id] ?? 0 }),
          },
          {
            key: 'knows',
            value:
              known.length === 0 ? (
                t('ui.inspector.nothing')
              ) : (
                <InlineList>
                  {known.map((row) => (
                    <span key={row.key}>
                      {t(`content.innovation.${row.key}` as 'content.innovation.agriculture')}
                    </span>
                  ))}
                </InlineList>
              ),
          },
          ...land,
        ],
      };
    }
    case 'polity': {
      const rec = registry.polities.get(id);
      if (!rec || rec.founded > year) return null;
      const founded = { key: 'founded', value: y(rec.founded) };
      if (rec.ended !== 0 && rec.ended <= year) {
        const status = t(
          `ui.inspector.endReason.${POLITY_END_REASONS[rec.endReason] ?? 'active'}` as 'ui.inspector.endReason.active',
        );
        return { status, rows: [founded, { key: 'ended', value: y(rec.ended) }] };
      }
      const at = history.polityAt(id, year);
      const city = settlementOf(session, at.capital, year);
      const capital: EntityRef = { kind: 'province', id: at.capital };
      const reign = session.rulers.reignsUntil(id, k).at(-1);
      return {
        status: t('ui.inspector.active'),
        rows: [
          founded,
          city === 0
            ? { key: 'capital', value: linkOr(capital) }
            : {
                key: 'capital',
                value: link({ kind: 'settlement', id: city }),
                note: link(capital),
              },
          { key: 'provinces', value: formatNumber(i18n, at.provinces.length) },
          {
            key: 'population',
            value: formatPersons(i18n, at.population),
            note: t('ui.inspector.persons'),
          },
          {
            key: 'ruler',
            value: linkOr({ kind: 'person', id: reign?.person ?? 0 }),
            ...(reign && {
              note: t('ui.inspector.since', { year: y(session.yearAt(reign.fromK)) }),
            }),
          },
        ],
      };
    }
    case 'settlement': {
      const rec = registry.settlements.get(id);
      if (!rec || rec.founded > year) return null;
      const level = frame.level[rec.province] ?? NO_LEVEL;
      return {
        ...(level !== NO_LEVEL
          ? { status: levelName(t, level) }
          : underwater(rec.province) && { status: underwaterSince(rec.province) }),
        rows: [
          { key: 'province', value: link({ kind: 'province', id: rec.province }) },
          { key: 'founded', value: y(rec.founded) },
          { key: 'level', value: level === NO_LEVEL ? none : levelName(t, level) },
          {
            key: 'population',
            value: t('ui.inspector.urban', {
              pct: formatPercent(i18n, series()?.urban[rec.province] ?? 0),
            }),
          },
        ],
      };
    }
    case 'person': {
      const rec = registry.persons.get(id);
      if (!rec || rec.born > year) return null;
      const dead = rec.died !== 0 && rec.died <= year;
      const age = t('ui.inspector.ageYears', { count: (dead ? rec.died : year) - rec.born });
      const ruled = session.rulers
        .ruledBy(id)
        .filter((p) => session.rulers.reignsUntil(p, k).some((r) => r.person === id));
      // "Gobierna" solo si a esta fecha sigue al frente de un estado que existe.
      const rules =
        !dead &&
        ruled.some((p) => {
          const ended = registry.polities.get(p)?.ended ?? 0;
          return session.rulers.rulerAt(p, k) === id && (ended === 0 || ended > year);
        });
      return {
        ...(!dead && { status: t('ui.inspector.alive') }),
        rows: [
          { key: 'born', value: y(rec.born) },
          dead ? { key: 'died', value: y(rec.died), note: age } : { key: 'age', value: age },
          { key: 'culture', value: linkOr({ kind: 'culture', id: rec.culture }) },
          {
            key: 'parents',
            value:
              rec.father === 0 && rec.mother === 0 ? (
                none
              ) : (
                <InlineList>
                  {[rec.father, rec.mother]
                    .filter((p) => p !== 0)
                    .map((p) => (
                      <span key={p}>{link({ kind: 'person', id: p })}</span>
                    ))}
                </InlineList>
              ),
          },
          {
            key: rules ? 'rules' : 'ruled',
            value:
              ruled.length === 0 ? (
                none
              ) : (
                <InlineList>
                  {ruled.map((p) => (
                    <span key={p}>{link({ kind: 'polity', id: p })}</span>
                  ))}
                </InlineList>
              ),
          },
        ],
      };
    }
    case 'culture': {
      const rec = registry.cultures.get(id);
      if (!rec || rec.founded > year) return null;
      const majority = frame.culture.reduce((n, c) => n + (c === id ? 1 : 0), 0);
      return {
        rows: [
          { key: 'language', value: registry.languages.get(rec.language)?.name ?? none },
          { key: 'founded', value: y(rec.founded) },
          { key: 'origin', value: linkOr({ kind: 'province', id: rec.origin }) },
          {
            key: 'provinces',
            value: t('ui.inspector.majority', { total: formatNumber(i18n, majority) }),
          },
        ],
      };
    }
    case 'war': {
      const rec = registry.wars.get(id);
      if (!rec || rec.started > year) return null;
      const ended = rec.ended !== 0 && rec.ended <= year;
      const outcome = outcomeName(t, rec.outcome, ended);
      return {
        status: outcome,
        rows: [
          { key: 'attacker', value: link({ kind: 'polity', id: rec.attacker }) },
          { key: 'defender', value: link({ kind: 'polity', id: rec.defender }) },
          { key: 'started', value: y(rec.started) },
          { key: 'ended', value: ended ? y(rec.ended) : none },
          { key: 'outcome', value: outcome },
        ],
      };
    }
  }
}
