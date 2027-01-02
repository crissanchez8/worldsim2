// La vista en vivo (P2.8, D57): el mapa ocupa todo y los paneles se pliegan. Archivo propio: usa
// `IconButton`, que trae Base UI, y las páginas (entre ellas "Crear") no lo necesitan (L-033).
import type { ReactNode } from 'react';
import { IconButton } from '../components/IconButton';
import css from './Shell.module.css';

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
  /**
   * El mapa. Sin él, la estructura es una capa transparente sobre un mapa que ya está dibujado
   * detrás (en la app persiste entre rutas) y deja pasar el mouse.
   */
  readonly map?: ReactNode;
  readonly banners?: ReactNode;
  readonly rail: SidePanel;
  /** null = nada seleccionado: el mapa queda libre. */
  readonly inspector: { readonly label: string; readonly children: ReactNode } | null;
  readonly bottom: ReactNode;
  readonly bottomLabel: string;
}) {
  return (
    <div className={css['live']} data-overlay={map === undefined || undefined}>
      {map !== undefined && <main className={css['map']}>{map}</main>}
      {topBar}
      <div className={css['middle']}>
        <aside
          className={css['rail']}
          data-covers-map=""
          aria-label={rail.label}
          data-open={rail.open}
        >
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
        <div className={css['banners']} data-covers-map="items">
          {banners}
        </div>
        {inspector && (
          <aside className={css['inspector']} data-covers-map="" aria-label={inspector.label}>
            {inspector.children}
          </aside>
        )}
      </div>
      <section className={css['bottom']} data-covers-map="" aria-label={bottomLabel}>
        {bottom}
      </section>
    </div>
  );
}
