// Lo que el sistema le cuenta a la persona: avisos, progreso, vacíos y errores. Todo
// nativo: los toasts, que necesitan Base UI, van en `Toast.tsx`.
import { type ReactNode, useId } from 'react';
import { cx } from '../cx';
import { Icon, type IconName } from '../icons/Icon';
import css from './Feedback.module.css';

export type Tone = 'info' | 'success' | 'warning' | 'error';

const TONE_ICON: Record<Tone, IconName> = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

/** Aviso dentro de la pantalla. `error` interrumpe al lector de pantalla; el resto espera. */
export function Notice({
  tone,
  children,
  action,
}: {
  readonly tone: Tone;
  readonly children: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx(css['notice'], css[tone])}>
      <Icon name={TONE_ICON[tone]} />
      <div className={css['noticeBody']}>{children}</div>
      {action}
    </div>
  );
}

/** Avance de un trabajo; `value` null = no se sabe cuánto falta. */
export function Progress({
  label,
  value,
  max,
  valueText,
}: {
  readonly label: string;
  readonly value: number | null;
  readonly max: number;
  readonly valueText?: string;
}) {
  const id = useId();
  return (
    <div
      role="progressbar"
      aria-labelledby={id}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value ?? undefined}
      aria-valuetext={valueText}
      className={css['progress']}
      data-indeterminate={value === null || undefined}
    >
      <div className={css['progressHead']}>
        <span id={id}>{label}</span>
        {valueText && <span className={css['progressValue']}>{valueText}</span>}
      </div>
      <div className={css['progressTrack']}>
        <div
          className={css['progressFill']}
          style={value === null ? undefined : { width: `${(100 * value) / Math.max(1, max)}%` }}
        />
      </div>
    </div>
  );
}

/** Lugar reservado de algo que está cargando: mismas líneas que el contenido, sin saltos. */
export function Skeleton({
  lines,
  label,
}: {
  readonly lines: number;
  /** Lo que se está cargando, para el lector de pantalla. */
  readonly label: string;
}) {
  return (
    <div role="status" className={css['skeleton']}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={css['skeletonLine']} aria-hidden="true" />
      ))}
    </div>
  );
}

/** Vacío o error que ocupa el lugar del contenido: qué pasa y qué se puede hacer. */
export function EmptyState({
  title,
  children,
  action,
  tone = 'empty',
}: {
  readonly title: string;
  readonly children?: ReactNode;
  readonly action?: ReactNode;
  readonly tone?: 'empty' | 'error';
}) {
  return (
    <div className={css['empty']} {...(tone === 'error' && { role: 'alert' })}>
      <p className={css['emptyTitle']}>
        {tone === 'error' && <Icon name="error" />}
        {title}
      </p>
      {children && <div className={css['emptyBody']}>{children}</div>}
      {action}
    </div>
  );
}

export function Badge({ tone, children }: { readonly tone?: Tone; readonly children: ReactNode }) {
  return (
    <span className={cx(css['badge'], tone && css[tone])}>
      {tone && <Icon name={TONE_ICON[tone]} size={12} />}
      {children}
    </span>
  );
}

export function Kbd({ children }: { readonly children: string }) {
  return <kbd className={css['kbd']}>{children}</kbd>;
}
