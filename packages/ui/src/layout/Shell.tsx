// Estructura de pantalla (P2.8, D57): la vista en vivo y las páginas. Solo lugares: el contenido lo
// pone la app. En la vista en vivo el mapa ocupa todo y los paneles se pliegan.
import type { ReactNode } from 'react';
import { IconButton } from '../components/Button';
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
    <header className={css['topBar']}>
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

export interface SidePanel {
  readonly label: string;
  readonly children: ReactNode;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly toggleLabel: string;
}

export function LiveShell({
  topBar,
  map,
  banners,
  rail,
  inspector,
  bottom,
  bottomLabel,
}: {
  readonly topBar: ReactNode;
  readonly map: ReactNode;
  readonly banners?: ReactNode;
  readonly rail: SidePanel;
  /** null = nada seleccionado: el mapa queda libre. */
  readonly inspector: { readonly label: string; readonly children: ReactNode } | null;
  readonly bottom: ReactNode;
  readonly bottomLabel: string;
}) {
  return (
    <div className={css['live']}>
      <main className={css['map']}>{map}</main>
      {topBar}
      <div className={css['middle']}>
        <aside className={css['rail']} aria-label={rail.label} data-open={rail.open}>
          <div className={css['railHead']}>
            {rail.open && <h2>{rail.label}</h2>}
            <IconButton
              icon={rail.open ? 'collapse' : 'expand'}
              label={rail.toggleLabel}
              aria-expanded={rail.open}
              onClick={rail.onToggle}
            />
          </div>
          {rail.open && <div className={css['railBody']}>{rail.children}</div>}
        </aside>
        <div className={css['banners']}>{banners}</div>
        {inspector && (
          <aside className={css['inspector']} aria-label={inspector.label}>
            {inspector.children}
          </aside>
        )}
      </div>
      <section className={css['bottom']} aria-label={bottomLabel}>
        {bottom}
      </section>
    </div>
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
