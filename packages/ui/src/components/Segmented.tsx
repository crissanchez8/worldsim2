// Elegir una opción entre pocas, todas a la vista: velocidades, idioma, "a la fecha / al final".
// Radios nativos (flechas, foco y lectura los da el navegador, sin peso: D73); con más de 5
// opciones va Select o RadioList.
import { useId } from 'react';
import { cx } from '../cx';
import { Icon, type IconName } from '../icons/Icon';
import css from './Segmented.module.css';

export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
  /** Con ícono, el texto pasa a ser solo el nombre accesible. */
  readonly icon?: IconName;
  readonly disabled?: boolean;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'regular',
}: {
  readonly label: string;
  readonly options: readonly Option<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly size?: 'compact' | 'regular';
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cx(css['group'], css[size])}>
      {options.map((o) => (
        <label key={o.value} className={css['option']}>
          <input
            type="radio"
            className="control-overlay"
            name={name}
            checked={o.value === value}
            disabled={o.disabled ?? false}
            {...(o.icon && { 'aria-label': o.label })}
            onChange={() => {
              onChange(o.value);
            }}
          />
          {o.icon ? <Icon name={o.icon} /> : o.label}
        </label>
      ))}
    </div>
  );
}
