// Enlace a otra entidad: en el inspector la selecciona (con vuelta atrás); en una ficha abre su
// ficha. Al pasar el mouse o enfocarlo muestra una tarjeta con lo esencial.
import { useNavigate } from '@tanstack/react-router';
import { EntityLink as Link, Fact, Facts } from '@ws/ui/components';
import { useTranslation } from 'react-i18next';
import { capitalize, entityName } from '../live/event-text';
import type { LiveSession } from '../live/live-session';
import { entityPath, useWorldHref } from '../ui/links';
import { useUi } from '../ui/store';
import type { EntityRef } from '../worker/sim-protocol';
import { useEntityScope } from './context';
import { entityFacts, PREVIEW_ROWS } from './entity-facts';

/** Enlace sin tarjeta, para tablas y listas largas. */
export function PlainEntityLink({
  entity,
  children,
}: {
  readonly entity: EntityRef;
  readonly children: string;
}) {
  const navigate = useNavigate();
  const href = useWorldHref()(entityPath(entity));
  return (
    <Link
      href={href}
      onSelect={() => {
        void navigate({ href });
      }}
    >
      {children}
    </Link>
  );
}

/** Se arma recién cuando la tarjeta se abre. */
function PreviewFacts({
  session,
  entity,
  k,
}: {
  readonly session: LiveSession;
  readonly entity: EntityRef;
  readonly k: number;
}) {
  const { t, i18n } = useTranslation();
  const facts = entityFacts(entity, {
    t,
    i18n,
    session,
    k,
    link: (ref) => entityName(t, session.registry, ref),
  });
  if (!facts) return <p>{t('ui.inspector.notYet')}</p>;
  return (
    <Facts>
      {facts.rows
        .filter((r) => PREVIEW_ROWS[entity.kind].includes(r.key))
        .map((r) => (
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

export function EntityLink({ entity }: { readonly entity: EntityRef }) {
  const { t, i18n } = useTranslation();
  const { session, k, density } = useEntityScope();
  const select = useUi((s) => s.select);
  const navigate = useNavigate();
  const href = useWorldHref()(entityPath(entity));
  const name = entityName(t, session.registry, entity);
  return (
    <Link
      href={href}
      onSelect={() => {
        if (density === 'panel') select(entity);
        else void navigate({ href });
      }}
      preview={{
        kind: t(`ui.kind.${entity.kind}` as 'ui.kind.province'),
        name: capitalize(name, i18n.language),
        ...(entity.kind === 'polity' && {
          emblemSeed: session.political?.seedOf(entity.id) ?? entity.id,
        }),
        facts: <PreviewFacts session={session} entity={entity} k={k} />,
      }}
    >
      {name}
    </Link>
  );
}
