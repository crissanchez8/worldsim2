// Botón de solo ícono. Archivo propio: trae el Tooltip (Base UI), y lo que comparte archivo con
// `Button` se baja con "Crear" (L-031, L-033).
import type { ComponentPropsWithRef } from 'react';
import { cx } from '../cx';
import { Icon, type IconName } from '../icons/Icon';
import css from './Button.module.css';
import { Tooltip } from './Tooltip';

export interface IconButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'aria-label'
> {
  readonly icon: IconName;
  /** Nombre accesible; también es el tooltip. */
  readonly label: string;
}

/** Solo para acciones universales (cerrar, volver, plegar). Lo demás lleva texto. */
export function IconButton({ icon, label, className, ...rest }: IconButtonProps) {
  return (
    <Tooltip text={label}>
      <button
        type="button"
        {...rest}
        aria-label={label}
        className={cx(css['button'], css['quiet'], css['icon'], className)}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  );
}
