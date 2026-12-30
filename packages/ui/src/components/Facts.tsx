// Pares rótulo → valor y listas en línea. La puntuación la pone el CSS, nunca el texto.
import { Children, type ReactNode } from 'react';
import css from './Facts.module.css';

export function Facts({ children }: { readonly children: ReactNode }) {
  return <dl className={css['facts']}>{children}</dl>;
}

export function Fact({
  label,
  note,
  children,
}: {
  readonly label: string;
  /** Unidad o contexto, en tono menor. */
  readonly note?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={css['fact']}>
      <dt>{label}</dt>
      <dd>
        {children}
        {note && <span className={css['note']}>{note}</span>}
      </dd>
    </div>
  );
}

/** Enumeración corta, separada por puntos medios. */
export function InlineList({ children }: { readonly children: ReactNode }) {
  return (
    <ul className={css['inline']}>
      {Children.toArray(children).map((child, i) => (
        <li key={i}>{child}</li>
      ))}
    </ul>
  );
}

/** Cifra principal de una página. En fila y sin caja: la jerarquía la da el tamaño. */
export function Figure({
  label,
  value,
  note,
  children,
}: {
  readonly label: string;
  readonly value: string;
  readonly note?: string;
  /** Sparkline opcional. */
  readonly children?: ReactNode;
}) {
  return (
    <div className={css['figure']}>
      <dt>{label}</dt>
      <dd>
        <span className={css['value']}>{value}</span>
        {note && <span className={css['note']}>{note}</span>}
        {children}
      </dd>
    </div>
  );
}

export function FigureRow({ children }: { readonly children: ReactNode }) {
  return <dl className={css['figures']}>{children}</dl>;
}
