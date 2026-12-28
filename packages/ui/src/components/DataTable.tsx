// Tabla de datos: ordenable por columna, con encabezado fijo y filas virtualizadas (miles de
// entidades). Los números van a la derecha y tabulares; el orden se anuncia con `aria-sort`.
import { useVirtualizer } from '@tanstack/react-virtual';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { cx } from '../cx';
import { Icon } from '../icons/Icon';
import css from './DataTable.module.css';

export interface TableColumn<R> {
  readonly key: string;
  readonly label: string;
  /**
   * `number` y `date` van a la derecha y el primer clic ordena de mayor a menor. Solo `number` usa
   * cifras tabulares: en las fechas separan la puntuación.
   */
  readonly kind?: 'text' | 'number' | 'date';
  /** Ancho en `grid-template-columns`; por defecto, una parte igual. */
  readonly width?: string;
  readonly cell: (row: R) => ReactNode;
  readonly sort: (row: R) => number | string;
}

/** Alto de fila (px): el mínimo táctil de WCAG 2.2 AA más aire. */
const ROW_PX = 32;
const OVERSCAN = 12;

const isEnd = (kind: TableColumn<never>['kind']) => kind === 'number' || kind === 'date';
const kindClass = (kind: TableColumn<never>['kind']) => [
  isEnd(kind) && css['end'],
  kind === 'number' && css['tabular'],
];

interface Sort {
  readonly key: string;
  readonly dir: 1 | -1;
}

export function DataTable<R>({
  label,
  columns,
  rows,
  rowKey,
  initialSort,
  empty,
  height,
}: {
  readonly label: string;
  readonly columns: readonly TableColumn<R>[];
  readonly rows: readonly R[];
  readonly rowKey: (row: R) => string;
  readonly initialSort?: Sort;
  /** Qué mostrar sin filas. */
  readonly empty: ReactNode;
  /** Alto del cuerpo (px); con menos filas, se achica. */
  readonly height: number;
}) {
  const [sort, setSort] = useState<Sort | null>(initialSort ?? null);
  const sorted = useMemo(() => {
    const by = columns.find((c) => c.key === sort?.key);
    if (!sort || !by) return rows;
    return [...rows].sort((a, b) => {
      const x = by.sort(a);
      const y = by.sort(b);
      const c =
        typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return c * sort.dir || rowKey(a).localeCompare(rowKey(b));
    });
  }, [rows, columns, sort, rowKey]);

  const scroller = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual no es compatible con el compilador de React; no se usa
  const virtual = useVirtualizer({
    count: sorted.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_PX,
    overscan: OVERSCAN,
    initialRect: { width: 0, height },
  });
  const template = columns.map((c) => c.width ?? 'minmax(0, 1fr)').join(' ');

  if (rows.length === 0) return <>{empty}</>;
  return (
    <div role="table" aria-label={label} aria-rowcount={sorted.length + 1} className={css['table']}>
      <div role="rowgroup">
        <div
          role="row"
          aria-rowindex={1}
          className={css['head']}
          style={{ gridTemplateColumns: template }}
        >
          {columns.map((c) => {
            const active = sort?.key === c.key;
            return (
              <div
                key={c.key}
                role="columnheader"
                aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
                className={cx(...kindClass(c.kind))}
              >
                <button
                  type="button"
                  className={css['sort']}
                  onClick={() => {
                    setSort(
                      active
                        ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 }
                        : { key: c.key, dir: isEnd(c.kind) ? -1 : 1 },
                    );
                  }}
                >
                  {c.label}
                  <span className={css['arrow']} data-active={active || undefined}>
                    <Icon name={active && sort.dir === 1 ? 'sortUp' : 'sortDown'} size={12} />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div
        ref={scroller}
        role="rowgroup"
        // Con teclado también se tiene que poder desplazar.
        tabIndex={0}
        aria-label={label}
        className={css['body']}
        style={{ height: Math.min(height, sorted.length * ROW_PX) }}
      >
        <div role="presentation" style={{ height: virtual.getTotalSize(), position: 'relative' }}>
          {virtual.getVirtualItems().map((item) => {
            const row = sorted[item.index];
            if (row === undefined) return null;
            return (
              <div
                key={rowKey(row)}
                role="row"
                aria-rowindex={item.index + 2}
                className={css['row']}
                style={{
                  gridTemplateColumns: template,
                  height: ROW_PX,
                  transform: `translateY(${item.start}px)`,
                }}
              >
                {columns.map((c) => (
                  <div key={c.key} role="cell" className={cx(...kindClass(c.kind))}>
                    {c.cell(row)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
