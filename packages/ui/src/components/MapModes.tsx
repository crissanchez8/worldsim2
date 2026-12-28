// Modos de mapa: un solo grupo de radios, agrupado por tema porque de P3 a P10 llegan a unos 20.
import { useId } from 'react';
import css from './MapModes.module.css';

export interface MapModeGroup<T extends string> {
  readonly key: string;
  /** Sin título cuando hay un solo grupo. */
  readonly label?: string;
  readonly modes: readonly {
    readonly value: T;
    readonly label: string;
    readonly shortcut?: string;
  }[];
}

export function MapModeSwitcher<T extends string>({
  label,
  groups,
  value,
  onChange,
}: {
  readonly label: string;
  readonly groups: readonly MapModeGroup<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={css['modes']}>
      {groups.map((g) => (
        <div key={g.key} {...(g.label && { role: 'group', 'aria-labelledby': `${id}-${g.key}` })}>
          {g.label && (
            <p id={`${id}-${g.key}`} className={css['group']}>
              {g.label}
            </p>
          )}
          {g.modes.map((m) => (
            <label key={m.value} className={css['mode']}>
              <input
                type="radio"
                className="control-overlay"
                name={id}
                checked={m.value === value}
                aria-label={m.label}
                aria-keyshortcuts={m.shortcut}
                onChange={() => {
                  onChange(m.value);
                }}
              />
              {m.label}
              {m.shortcut && <span className={css['shortcut']}>{m.shortcut}</span>}
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
