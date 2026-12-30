// "¿Por qué?" (P1.6, D50): el estado exacto a la fecha, a pedido (keyframe + re-simulación en el
// Worker: ≤ 500 ms en vivo; desde un archivo, hasta 999 años de re-simulación). Cada stat muestra su
// base y lo que suma o multiplica cada innovación y modificador, con su fuente.
import { Innovations } from '@ws/content';
import { formatNumber, formatYear } from '@ws/i18n';
import type { StatExplanation } from '@ws/sim';
import {
  Breakdown,
  type BreakdownOp,
  type BreakdownTerm,
  Button,
  Fact,
  Facts,
  InlineList,
  Notice,
  Panel,
  Skeleton,
} from '@ws/ui/components';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LiveSession } from '../live/live-session';
import type { SimInspected } from '../worker/sim-client';
import type { EntityRef } from '../worker/sim-protocol';
import { useEntityScope } from './context';
import css from './entity.module.css';
import { EntityLink } from './EntityLink';
import { formatPercent, formatPersons, formatStat } from './format';

type State =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'done'; readonly result: SimInspected }
  | { readonly kind: 'error'; readonly message: string };

const OP_SIGN: Readonly<Record<BreakdownOp, string>> = { add: '+', mul: '×', min: '≤', max: '≥' };

function Stat({ e }: { readonly e: StatExplanation }) {
  const { t, i18n } = useTranslation();
  const { density } = useEntityScope();
  // Un factor no tiene unidad; lo demás va en la del stat, con la escala del sistema aplicada.
  const term = (key: string, source: string, op: BreakdownOp, value: number): BreakdownTerm => {
    const amount = op === 'mul' ? value : value * e.scale;
    const text = op === 'mul' ? formatNumber(i18n, value) : formatStat(i18n, e.unit, amount);
    const sign = op === 'add' && amount < 0 ? '' : OP_SIGN[op];
    return { key, source, op, amount, text: `${sign} ${text}`.trim() };
  };
  return (
    <Breakdown
      level={density === 'panel' ? 4 : 3}
      label={t(`ui.stat.${e.stat}` as 'ui.stat.cropYield')}
      value={formatStat(i18n, e.unit, e.value)}
      unit={e.unit === 'fraction' ? '' : t(`ui.unit.${e.unit}` as 'ui.unit.days')}
      base={{
        label: t('ui.why.base'),
        amount: e.base * e.scale,
        text: formatStat(i18n, e.unit, e.base * e.scale),
      }}
      terms={[
        ...e.innovations.map((i) =>
          term(
            `i${i.source.id}`,
            t(
              `content.innovation.${Innovations.rows[i.source.id]?.key ?? 'agriculture'}` as 'content.innovation.agriculture',
            ),
            i.op,
            i.value,
          ),
        ),
        ...e.modifiers.map((m) =>
          term(
            `m${m.modifier}`,
            t('ui.why.modifier', { source: `${m.source.kind} ${m.source.id}` }),
            m.op,
            m.value,
          ),
        ),
      ]}
    />
  );
}

/** Lo que solo sabe el estado completo; lo demás ya está en los datos de la ficha. */
function ExactFacts({ result }: { readonly result: SimInspected }) {
  const { t, i18n } = useTranslation();
  const d = result.detail;
  const pct = (f: number) => t('ui.inspector.percent', { value: formatPercent(i18n, f) });
  const polities = (ids: readonly number[]): ReactNode =>
    ids.length === 0 ? (
      t('ui.inspector.none')
    ) : (
      <InlineList>
        {ids.map((id) => (
          <EntityLink key={id} entity={{ kind: 'polity', id }} />
        ))}
      </InlineList>
    );
  switch (d.kind) {
    case 'province':
      return (
        <Facts>
          <Fact label={t('ui.why.cropShare')}>{pct(d.cropShare)}</Fact>
          <Fact label={t('ui.why.foodSecurity')}>{pct(d.foodSecurity)}</Fact>
          <Fact label={t('ui.why.cultures')}>
            <InlineList>
              {d.cultures.map((c) => (
                <span key={c.culture}>
                  <EntityLink entity={{ kind: 'culture', id: c.culture }} />{' '}
                  <span className={css['muted']}>{formatPersons(i18n, c.persons)}</span>
                </span>
              ))}
            </InlineList>
          </Fact>
        </Facts>
      );
    case 'polity':
      return (
        <Facts>
          <Fact label={t('ui.inspector.heir')}>
            {d.heir === 0 ? (
              t('ui.inspector.none')
            ) : (
              <EntityLink entity={{ kind: 'person', id: d.heir }} />
            )}
          </Fact>
        </Facts>
      );
    case 'person':
      return (
        <Facts>
          <Fact label={t('ui.inspector.heirOf')}>{polities(d.heirOf)}</Fact>
        </Facts>
      );
    case 'settlement':
    case 'culture':
    case 'war':
      return null;
  }
}

/**
 * De quién se calcula el porqué. El de un asentamiento es el de su provincia: la gente en ciudades
 * sale de ahí, y se muestra solo ese término.
 */
function whySource(session: LiveSession, entity: EntityRef): EntityRef {
  if (entity.kind !== 'settlement') return entity;
  const province = session.registry.settlements.get(entity.id)?.province ?? 0;
  return province === 0 ? entity : { kind: 'province', id: province };
}

/** Usar con `key` por entidad: al cambiar de ficha, el cálculo anterior no sirve. */
export function WhyPanel({
  entity,
  canContinue,
}: {
  readonly entity: EntityRef;
  readonly canContinue: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { session, k, density } = useEntityScope();
  const [state, setState] = useState<State>({ kind: 'idle' });

  const compute = () => {
    setState({ kind: 'loading' });
    session.inspect(k, whySource(session, entity)).then(
      (result) => {
        setState({ kind: 'done', result });
      },
      (error: unknown) => {
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      },
    );
  };
  const year = (at: number) => formatYear(i18n, session.yearAt(at));

  const body = () => {
    if (!canContinue) return <p>{t('ui.why.notAvailable')}</p>;
    switch (state.kind) {
      case 'idle':
        return (
          <Button icon="why" onClick={compute}>
            {t(entity.kind === 'person' ? 'ui.why.computeSuccession' : 'ui.why.compute')}
          </Button>
        );
      case 'loading':
        return <Skeleton lines={4} label={t('ui.why.computing')} />;
      case 'error':
        return (
          <Notice tone="error" action={<Button onClick={compute}>{t('ui.world.retry')}</Button>}>
            {t('ui.why.error', { message: state.message })}
          </Notice>
        );
      case 'done': {
        const { detail } = state.result;
        return (
          <>
            <div className={css['at']}>
              <p role="status">{t('ui.why.at', { year: year(state.result.k) })}</p>
              {state.result.k !== k && (
                <Button size="compact" onClick={compute}>
                  {t('ui.why.refresh', { year: year(k) })}
                </Button>
              )}
            </div>
            {entity.kind !== 'settlement' && <ExactFacts result={state.result} />}
            {(detail.kind === 'province' || detail.kind === 'polity') &&
              detail.stats
                .filter((e) => entity.kind !== 'settlement' || e.stat === 'urbanShare')
                .map((e) => <Stat key={e.stat} e={e} />)}
          </>
        );
      }
    }
  };
  return (
    <Panel
      title={t(entity.kind === 'person' ? 'ui.why.succession' : 'ui.why.title')}
      level={density === 'panel' ? 3 : 2}
    >
      <div className={css['stack']}>{body()}</div>
    </Panel>
  );
}

/** Qué entidades tienen algo que solo sabe el estado completo. */
export const HAS_WHY: ReadonlySet<EntityRef['kind']> = new Set([
  'province',
  'polity',
  'settlement',
  'person',
]);
