import { Tabs as Base } from '@base-ui/react/tabs';
import type { ReactNode } from 'react';
import css from './Navigation.module.css';

export interface TabItem<T extends string> {
  readonly value: T;
  readonly label: string;
  /** Cantidad de elementos, ya con formato. */
  readonly count?: string;
}

export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  children,
}: {
  readonly label: string;
  readonly items: readonly TabItem<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  /** Contenido de la pestaña elegida. */
  readonly children: ReactNode;
}) {
  return (
    <Base.Root
      value={value}
      onValueChange={(next) => {
        onChange(next as T);
      }}
    >
      <Base.List aria-label={label} className={css['tabs']}>
        {items.map((item) => (
          <Base.Tab key={item.value} value={item.value} className={css['tab']}>
            {item.label}
            {item.count && <span className={css['count']}>{item.count}</span>}
          </Base.Tab>
        ))}
      </Base.List>
      <Base.Panel value={value} className={css['panel']}>
        {children}
      </Base.Panel>
    </Base.Root>
  );
}

/** Migas: el último es la página actual. Los enlaces los arma la app (router). */
export function Breadcrumb({
  label,
  links,
  current,
}: {
  readonly label: string;
  readonly links: readonly ReactNode[];
  readonly current: string;
}) {
  return (
    <nav aria-label={label}>
      <ol className={css['crumbs']}>
        {links.map((link, i) => (
          <li key={i}>{link}</li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
