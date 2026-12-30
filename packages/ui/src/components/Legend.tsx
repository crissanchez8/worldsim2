import type { CSSProperties, ReactNode } from 'react';
import css from './Legend.module.css';

/** Leyenda de categorías: muestra (color, símbolo o trazo) y su nombre. */
export function Legend({
  items,
}: {
  readonly items: readonly {
    readonly key: string;
    readonly label: string;
    readonly swatch: ReactNode;
  }[];
}) {
  return (
    <ul className={css['legend']}>
      {items.map((item) => (
        <li key={item.key}>
          <span className={css['swatch']}>{item.swatch}</span>
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Uno o varios colores juntos. */
export function ColorSwatch({ colors }: { readonly colors: readonly string[] }) {
  return (
    <span className={css['colors']} aria-hidden="true">
      {colors.map((c) => (
        <span key={c} style={{ background: c }} />
      ))}
    </span>
  );
}

/** Escala de un modo de mapa continuo: la rampa entera con sus valores en los cortes. */
export function RampLegend({
  title,
  colors,
  ticks,
}: {
  /** Qué mide y en qué unidad ("Habitantes por km²"). */
  readonly title: string;
  readonly colors: readonly string[];
  /** Valores en los bordes de los pasos: uno más que los colores, o solo los extremos. */
  readonly ticks: readonly string[];
}) {
  return (
    <figure className={css['ramp']}>
      <figcaption>{title}</figcaption>
      <span
        className={css['steps']}
        aria-hidden="true"
        style={{ '--steps': colors.length } as CSSProperties}
      >
        {colors.map((c) => (
          <span key={c} style={{ background: c }} />
        ))}
      </span>
      <span className={css['ticks']}>
        {ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </span>
    </figure>
  );
}
