// Campos de formulario: rótulo siempre visible, ayuda debajo y el error al lado del campo. Son
// controles nativos (D73): "Crear" los usa y no paga el peso de Base UI.
import { type CSSProperties, type ReactNode, useId } from 'react';
import { cx } from '../cx';
import { Icon } from '../icons/Icon';
import css from './Field.module.css';
import type { Option } from './Segmented';

interface FieldText {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}

function Notes({ id, hint, error }: Omit<FieldText, 'label'> & { readonly id: string }) {
  if (error)
    return (
      <p id={id} className={css['error']}>
        <Icon name="error" />
        {error}
      </p>
    );
  return hint ? (
    <p id={id} className={css['hint']}>
      {hint}
    </p>
  ) : null;
}

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  action,
}: FieldText & {
  readonly value: string;
  readonly onChange?: (value: string) => void;
  readonly disabled?: boolean;
  /** Para copiar (un link): al enfocarlo se selecciona entero. */
  readonly readOnly?: boolean;
  /** Botón pegado al campo ("Aleatoria", "Copiar"). */
  readonly action?: ReactNode;
}) {
  const id = useId();
  const notes = `${id}-notes`;
  return (
    <div className={css['field']}>
      <label htmlFor={id} className={css['label']}>
        {label}
      </label>
      <div className={css['row']}>
        <input
          id={id}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? notes : undefined}
          className={css['input']}
          onChange={(e) => onChange?.(e.target.value)}
          onFocus={(e) => {
            if (readOnly) e.target.select();
          }}
        />
        {action}
      </div>
      <Notes id={notes} hint={hint} error={error} />
    </div>
  );
}

export function Slider({
  label,
  hint,
  value,
  min,
  max,
  step,
  format,
  onChange,
  disabled = false,
}: Omit<FieldText, 'error'> & {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Texto del valor, con su unidad (también lo lee el lector de pantalla). */
  readonly format: (value: number) => string;
  readonly onChange: (value: number) => void;
  readonly disabled?: boolean;
}) {
  const id = useId();
  const notes = `${id}-notes`;
  return (
    <div className={css['field']}>
      <div className={css['sliderHead']}>
        <label htmlFor={id} className={css['label']}>
          {label}
        </label>
        <span className={css['sliderValue']}>{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={format(value)}
        aria-describedby={hint ? notes : undefined}
        className={css['slider']}
        style={{ '--fill': (value - min) / (max - min) } as CSSProperties}
        onChange={(e) => {
          onChange(e.target.valueAsNumber);
        }}
      />
      <Notes id={notes} hint={hint} />
    </div>
  );
}

export interface RadioOption<T extends string> extends Option<T> {
  /** Aclaración: un dato corto ("1.500 provincias") o una oración, según `notes`. */
  readonly note?: string;
}

/** Opciones con aclaración, una por renglón. */
export function RadioList<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  notes = 'beside',
}: {
  readonly label: string;
  readonly options: readonly RadioOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
  /** Dónde va la aclaración: al lado si es un dato corto; debajo si es una oración. */
  readonly notes?: 'beside' | 'below';
}) {
  const name = useId();
  return (
    <fieldset className={css['field']} disabled={disabled}>
      <legend className={css['label']}>{label}</legend>
      {options.map((o) => (
        <label key={o.value} className={cx(css['radio'], notes === 'below' && css['stacked'])}>
          <input
            type="radio"
            name={name}
            checked={o.value === value}
            disabled={o.disabled ?? false}
            className={css['radioDot']}
            onChange={() => {
              onChange(o.value);
            }}
          />
          {o.label}
          {o.note && <span className={css['note']}>{o.note}</span>}
        </label>
      ))}
    </fieldset>
  );
}
