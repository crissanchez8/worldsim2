import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../cx';
import { Icon, type IconName } from '../icons/Icon';
import css from './Button.module.css';
import { Tooltip } from './Tooltip';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

interface Look {
  readonly variant?: ButtonVariant;
  readonly size?: 'compact' | 'regular' | 'large';
  readonly icon?: IconName;
}

const look = ({ variant = 'secondary', size = 'regular' }: Look) =>
  cx(css['button'], css[variant], css[size]);

export interface ButtonProps extends Look, Omit<ComponentPropsWithRef<'button'>, 'children'> {
  /** Verbo + objeto: qué va a pasar. */
  readonly children: ReactNode;
  /** Trabajo en curso: el control sigue enfocable, avisa y no responde. */
  readonly busy?: boolean;
}

export function Button({
  variant,
  size,
  icon,
  busy = false,
  className,
  children,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(look({ ...(variant && { variant }), ...(size && { size }) }), className)}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : onClick}
    >
      {busy ? <span className={css['spinner']} aria-hidden="true" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends Look, Omit<ComponentPropsWithRef<'a'>, 'children'> {
  readonly children: ReactNode;
}

/** Navega (tiene URL): se ve como botón, es un enlace. */
export function ButtonLink({ variant, size, icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <a
      {...rest}
      className={cx(look({ ...(variant && { variant }), ...(size && { size }) }), className)}
    >
      {icon && <Icon name={icon} />}
      {children}
    </a>
  );
}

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
