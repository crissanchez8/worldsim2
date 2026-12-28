// El "¿Por qué?" (ModifierBreakdown, P2.5): de la base al valor, un renglón por término con su
// fuente. Se entiende sin color: cada renglón dice la operación y la cantidad, y la barra muestra
// cuánto movió el valor.
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../cx';
import css from './Breakdown.module.css';
import { type BreakdownOp, breakdownSteps } from './breakdown-model';

export interface BreakdownTerm {
  readonly key: string;
  /** Fuente del término: innovación, evento, ley… (texto o enlace). */
  readonly source: ReactNode;
  readonly op: BreakdownOp;
  /** Cantidad, en la unidad del stat (o el factor, si multiplica). */
  readonly amount: number;
  /** Operación y cantidad con formato ("× 1,5"). */
  readonly text: string;
}

export function Breakdown({
  label,
  value,
  unit,
  base,
  terms,
  level = 3,
}: {
  readonly label: string;
  readonly value: string;
  readonly unit: string;
  readonly base: { readonly label: string; readonly amount: number; readonly text: string };
  readonly terms: readonly BreakdownTerm[];
  /** Nivel del título, según dónde se use (los títulos no saltean niveles). */
  readonly level?: 3 | 4;
}) {
  const Heading = level === 3 ? 'h3' : 'h4';
  const g = breakdownSteps(base.amount, terms);
  const bar = (from: number, to: number) =>
    ({ '--from': `${from * 100}%`, '--to': `${(1 - to) * 100}%` }) as CSSProperties;
  return (
    <section className={css['breakdown']}>
      <Heading className={css['head']}>
        <span>{label}</span>
        <span className={css['value']}>
          {value}
          <span className={css['unit']}>{unit}</span>
        </span>
      </Heading>
      <ol className={css['terms']}>
        <li>
          <span className={css['base']}>{base.label}</span>
          <span className={cx(css['bar'], css['barBase'])} style={bar(0, g.base)} />
          <span className={css['amount']}>{base.text}</span>
        </li>
        {terms.map((t, i) => {
          const step = g.steps[i];
          return (
            <li key={t.key}>
              <span>{t.source}</span>
              <span
                className={cx(css['bar'], step?.down && css['barDown'])}
                style={bar(step?.from ?? 0, step?.to ?? 0)}
              />
              <span className={css['amount']}>{t.text}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
