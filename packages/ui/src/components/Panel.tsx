import type { ReactNode } from 'react';
import css from './Panel.module.css';

/** Bloque del sistema: lo abre un filete fuerte, no una caja. */
export function Panel({
  title,
  actions,
  children,
  level = 2,
}: {
  readonly title: string;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly level?: 2 | 3;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className={css['panel']}>
      <div className={css['head']}>
        <Heading className={css['title']}>{title}</Heading>
        {actions && <div className={css['actions']}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}
