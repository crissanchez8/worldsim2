// El tiempo del mundo (P2.5): velocidades y línea de tiempo. La fecha que manda es la de la barra
// superior; acá se controla.
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { type Option, Segmented } from './Segmented';
import css from './Time.module.css';
import { fraction, type TimelineBand, yearAt, yearForKey } from './timeline-model';

export interface TimeControlsProps<T extends string> {
  readonly label: string;
  readonly speeds: readonly Option<T>[];
  readonly speed: T;
  readonly onSpeed: (speed: T) => void;
  /** Estado de la simulación adelantada ("simulado hasta 1900 d.C."). */
  readonly status?: ReactNode;
}

export function TimeControls<T extends string>({
  label,
  speeds,
  speed,
  onSpeed,
  status,
}: TimeControlsProps<T>) {
  return (
    <div className={css['controls']}>
      <Segmented label={label} options={speeds} value={speed} onChange={onSpeed} />
      {status && <p className={css['status']}>{status}</p>}
    </div>
  );
}

export interface TimelineHandle {
  /** Mueve la cabeza sin volver a renderizar (se llama en cada cuadro de la reproducción). */
  move(k: number): void;
}

export interface TimelineProps {
  readonly label: string;
  /** Años de la corrida completa. */
  readonly end: number;
  readonly playhead: number;
  /** Hasta dónde se vio (las eras y los hitos de más adelante no se muestran, D49). */
  readonly seen: number;
  /** Hasta dónde llegó la simulación: no se puede ir más allá. */
  readonly simulated: number;
  readonly bands: readonly TimelineBand[];
  /** Hitos (años con eventos importantes). */
  readonly markers: readonly number[];
  readonly ticks: readonly { readonly k: number; readonly label: string }[];
  /** Año con formato, para el lector de pantalla. */
  readonly formatYear: (k: number) => string;
  readonly onScrub: (k: number) => void;
  readonly ref?: Ref<TimelineHandle>;
}

const at = (f: number) => ({ '--at': f }) as CSSProperties;
const span = (from: number, to: number) =>
  ({ '--at': from, '--span': Math.max(0, to - from) }) as CSSProperties;

export function Timeline({
  label,
  end,
  playhead,
  seen,
  simulated,
  bands,
  markers,
  ticks,
  formatYear,
  onScrub,
  ref,
}: TimelineProps) {
  const slider = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const live = useRef(playhead);
  useEffect(() => {
    live.current = playhead;
  }, [playhead]);

  useImperativeHandle(
    ref,
    () => ({
      move(k) {
        live.current = k;
        head.current?.style.setProperty('--at', String(fraction(k, end)));
      },
    }),
    [end],
  );

  const scrubAt = (clientX: number) => {
    const rect = slider.current?.getBoundingClientRect();
    if (rect) onScrub(yearAt(clientX - rect.left, rect.width, end, simulated));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const target = yearForKey(e.key, e.shiftKey, Math.floor(live.current), simulated);
    if (target === null) return;
    e.preventDefault();
    // Los atajos globales (←/→) no tienen que moverla dos veces.
    e.stopPropagation();
    onScrub(target);
  };

  const now = Math.floor(playhead);
  return (
    <div className={css['timeline']}>
      <div
        ref={slider}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={now}
        aria-valuetext={formatYear(now)}
        className={css['track']}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubAt(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrubAt(e.clientX);
        }}
      >
        <span
          className={css['ahead']}
          style={span(fraction(seen, end), fraction(simulated, end))}
        />
        {bands.map((b) => (
          <span
            key={b.key}
            className={css['band']}
            style={{
              ...span(fraction(b.from, end), fraction(b.to, end)),
              background: `var(--era-${b.era})`,
            }}
          >
            <span className={css['era']}>{b.label}</span>
          </span>
        ))}
        {markers.map((k, i) => (
          <span key={`${k}-${i}`} className={css['marker']} style={at(fraction(k, end))} />
        ))}
        <span ref={head} className={css['head']} style={at(fraction(playhead, end))} />
      </div>
      <div className={css['ticks']} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.k} style={at(fraction(t.k, end))}>
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}
