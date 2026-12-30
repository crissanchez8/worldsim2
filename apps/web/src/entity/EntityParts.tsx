// Partes de una ficha (D57, D67): cabecera, datos, listas e historia. El inspector usa la cabecera
// y los datos; la página, todas, en dos columnas.
import { NO_LEVEL } from '@ws/history';
import type { events } from '@ws/core';
import { formatNumber, formatYear } from '@ws/i18n';
import { EntityHeader, EventList, Fact, Facts, InlineList, Panel } from '@ws/ui/components';
import { Icon, MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';
import { type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EventSymbol } from '../live/EventSymbol';
import { capitalize, entityName, eventSentence, eventText } from '../live/event-text';
import type { LiveSession } from '../live/live-session';
import type { EntityRef } from '../worker/sim-protocol';
import { useEntityScope } from './context';
import css from './entity.module.css';
import { EntityLink } from './EntityLink';
import { entityFacts } from './entity-facts';

/** Eventos de la entidad en su ficha (los más recientes). */
const PAGE_EVENTS = 200;
/** Gobernantes o guerras en una lista: los más recientes. */
const LIST_LIMIT = 40;

export function EntityHead({ entity }: { readonly entity: EntityRef }) {
  const { t, i18n } = useTranslation();
  const { session, k, density } = useEntityScope();
  const facts = entityFacts(entity, { t, i18n, session, k, link: () => null });
  return (
    <EntityHeader
      size={density}
      kind={t(`ui.kind.${entity.kind}` as 'ui.kind.province')}
      name={capitalize(entityName(t, session.registry, entity), i18n.language)}
      symbol={entitySymbol(entity, session, k, density === 'page' ? 32 : 24)}
      {...(facts?.status && { status: facts.status })}
      {...(entity.kind === 'polity' && {
        emblemSeed: session.political?.seedOf(entity.id) ?? entity.id,
      })}
      {...(density === 'page' && {
        asOf: t('ui.inspector.atDate', { year: formatYear(i18n, session.yearAt(k)) }),
      })}
    />
  );
}

/** Símbolo junto al nombre; null si el tipo no tiene (así la cabecera no deja un hueco). */
function entitySymbol(entity: EntityRef, session: LiveSession, k: number, size: number): ReactNode {
  if (entity.kind === 'war') return <Icon name="war" size={size} />;
  if (entity.kind !== 'settlement') return null;
  const province = session.registry.settlements.get(entity.id)?.province ?? 0;
  const level = session.history?.frameAtIndex(k).level[province] ?? NO_LEVEL;
  return level === NO_LEVEL ? null : (
    <MapSymbol name={SETTLEMENT_SYMBOLS[level] ?? 'village'} size={size} />
  );
}

export function EntityFactList({ entity }: { readonly entity: EntityRef }) {
  const { t, i18n } = useTranslation();
  const { session, k } = useEntityScope();
  const facts = entityFacts(entity, {
    t,
    i18n,
    session,
    k,
    link: (ref) => <EntityLink key={`${ref.kind}${ref.id}`} entity={ref} />,
  });
  if (!facts) return <p>{t('ui.inspector.notYet')}</p>;
  return (
    <Facts>
      {facts.rows.map((r) => (
        <Fact
          key={r.key}
          label={t(`ui.inspector.${r.key}` as 'ui.inspector.founded')}
          note={r.note}
        >
          {r.value}
        </Fact>
      ))}
    </Facts>
  );
}

/** Los más recientes de una lista larga, con cuántos quedan antes. */
function Recent({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly ReactNode[];
}) {
  const { t, i18n } = useTranslation();
  if (items.length === 0) return null;
  const hidden = Math.max(0, items.length - LIST_LIMIT);
  return (
    <Panel title={title}>
      <InlineList>
        {hidden > 0 && (
          <span className={css['muted']}>
            {t('ui.inspector.more', { total: formatNumber(i18n, hidden) })}
          </span>
        )}
        {items.slice(-LIST_LIMIT)}
      </InlineList>
    </Panel>
  );
}

/** Gobernantes y guerras de un estado. */
export function PolityLists({ polity }: { readonly polity: number }) {
  const { t, i18n } = useTranslation();
  const { session, k } = useEntityScope();
  const year = session.yearAt(k);
  const reigns = session.rulers.reignsUntil(polity, k);
  const wars = [...session.registry.wars].filter(
    ([, w]) => (w.attacker === polity || w.defender === polity) && w.started <= year,
  );
  return (
    <>
      <Recent
        title={t('ui.inspector.rulers')}
        items={reigns.map((r) => (
          <EntityLink key={`${r.fromK}-${r.person}`} entity={{ kind: 'person', id: r.person }} />
        ))}
      />
      <Recent
        title={t('ui.inspector.wars')}
        items={wars.map(([id, w]) => (
          <span key={id}>
            <EntityLink
              entity={{ kind: 'polity', id: w.attacker === polity ? w.defender : w.attacker }}
            />{' '}
            <span className={css['muted']}>{formatYear(i18n, w.started)}</span>
          </span>
        ))}
      />
    </>
  );
}

function involves(e: events.GameEvent, ref: EntityRef): boolean {
  if (e.place?.kind === ref.kind && e.place.id === ref.id) return true;
  return e.actors.some((a) => a.kind === ref.kind && a.id === ref.id);
}

/** Lo que le pasó a la entidad hasta la fecha, del más reciente al más viejo, con sus causas. */
export function EntityHistory({ entity }: { readonly entity: EntityRef }) {
  const { t, i18n } = useTranslation();
  const { session, k } = useEntityScope();
  const { history, registry } = session;
  const { kind, id } = entity;
  const found = useMemo(() => {
    const out: events.GameEvent[] = [];
    if (!history) return out;
    for (let i = Math.min(k, history.data.events.length) - 1; i >= 0; i--) {
      for (const e of history.data.events[i] ?? []) if (involves(e, { kind, id })) out.push(e);
      if (out.length >= PAGE_EVENTS) break;
    }
    return out;
  }, [history, k, kind, id]);

  const causes = (e: events.GameEvent) =>
    e.causes.flatMap((c) => {
      if (c.kind !== 'event') return [];
      const cause = session.eventById(c.id);
      return cause ? [{ id: c.id, text: eventText(t, registry, cause) }] : [];
    });
  return (
    <Panel title={t('ui.inspector.events')}>
      {found.length === 0 ? (
        <p>{t('ui.inspector.noEvents')}</p>
      ) : (
        <EventList
          label={t('ui.inspector.events')}
          variant="history"
          causeLabel={t('ui.inspector.by')}
          items={found.map((e) => {
            const why = causes(e);
            return {
              key: String(e.id),
              year: formatYear(i18n, e.year),
              symbol: <EventSymbol event={e} />,
              text: eventSentence(t, registry, e, i18n.language),
              ...(why.length > 0 && {
                cause: why.map((c) => (
                  <span key={c.id} className={css['cause']}>
                    {c.text}
                  </span>
                )),
              }),
            };
          })}
        />
      )}
    </Panel>
  );
}
