// Estructura de las páginas (P2.8, D57): barra superior, contenido y las dos columnas de la ficha.
// Solo lugares: el contenido lo pone la app. La vista en vivo está en `LiveShell.tsx`.
import type { ReactNode } from 'react';
import css from './Shell.module.css';

export function TopBar({
  title,
  center,
  actions,
}: {
  readonly title: ReactNode;
  readonly center?: ReactNode;
  readonly actions?: ReactNode;
}) {
  return (
    <header className={css['topBar']} data-covers-map="">
      <div className={css['title']}>{title}</div>
      {center && <div className={css['center']}>{center}</div>}
      <div className={css['actions']}>{actions}</div>
    </header>
  );
}

/** Nombre del mundo y sus parámetros. */
export function WorldTitle({
  name,
  details,
  heading = false,
}: {
  readonly name: string;
  readonly details: readonly string[];
  /** En la vista en vivo es el título de la pantalla; en una ficha, el título es la entidad. */
  readonly heading?: boolean;
}) {
  const Name = heading ? 'h1' : 'strong';
  return (
    <div className={css['world']}>
      <Name>{name}</Name>
      {details.map((d) => (
        <span key={d}>{d}</span>
      ))}
    </div>
  );
}

/** La fecha mostrada: el dato más mirado de la app. */
export function DateReadout({ year, era }: { readonly year: string; readonly era: string }) {
  return (
    <p className={css['date']}>
      <strong>{year}</strong>
      <span>{era}</span>
    </p>
  );
}

export function PageShell({
  topBar,
  children,
}: {
  readonly topBar: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={css['page']}>
      {topBar}
      <main className={css['content']}>{children}</main>
    </div>
  );
}

/** Dos columnas de la ficha (D67): datos a la izquierda, historia a la derecha. */
export function EntityColumns({
  data,
  history,
}: {
  readonly data: ReactNode;
  readonly history: ReactNode;
}) {
  return (
    <div className={css['columns']}>
      <div className={css['column']}>{data}</div>
      <div className={css['column']}>{history}</div>
    </div>
  );
}
