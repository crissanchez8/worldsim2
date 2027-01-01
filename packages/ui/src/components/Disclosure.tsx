// Controles plegados (D101). `<details>` nativo: teclado, lector de pantalla y buscar en la página
// andan solos, y "Crear" no paga el peso de Base UI (D73).
import type { ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import css from './Disclosure.module.css';

export function Disclosure({
  label,
  children,
}: {
  /** Qué hay adentro, como acción: "Ajustar a mano". */
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <details className={css['disclosure']}>
      <summary>
        <Icon name="chevronRight" />
        {label}
      </summary>
      <div className={css['content']}>{children}</div>
    </details>
  );
}
