// Eventos: el teletipo de la vista en vivo (`ticker`) y la historia de una ficha (`history`), con
// sus causas. Fecha, símbolo y frase; el tipo de evento se lee en la frase, el símbolo acompaña.
import type { ReactNode } from 'react';
import { cx } from '../cx';
import css from './EventList.module.css';

export interface EventItem {
  readonly key: string;
  /** Fecha con formato. Si repite la del renglón anterior, se atenúa. */
  readonly year: string;
  readonly symbol?: ReactNode;
  readonly text: ReactNode;
  /** Qué lo causó. */
  readonly cause?: ReactNode;
  readonly onSelect?: () => void;
}

export function EventList({
  label,
  items,
  variant,
  causeLabel,
}: {
  readonly label: string;
  readonly items: readonly EventItem[];
  readonly variant: 'ticker' | 'history';
  /** Conector antes de la causa ("por"). */
  readonly causeLabel: string;
}) {
  return (
    <ol aria-label={label} className={cx(css['list'], css[variant])}>
      {items.map((item, i) => {
        const body = (
          <>
            <time
              className={css['year']}
              data-repeated={items[i - 1]?.year === item.year || undefined}
            >
              {item.year}
            </time>
            <span className={css['symbol']}>{item.symbol}</span>
            <span className={css['text']}>{item.text}</span>
          </>
        );
        return (
          <li key={item.key} className={css['item']}>
            {item.onSelect ? (
              <button type="button" className={css['row']} onClick={item.onSelect}>
                {body}
              </button>
            ) : (
              <div className={css['row']}>{body}</div>
            )}
            {item.cause && (
              <p className={css['cause']}>
                <span className={css['by']}>{causeLabel}</span>
                {item.cause}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
