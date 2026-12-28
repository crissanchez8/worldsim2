// Lo que el sistema le cuenta a la persona: avisos, progreso, vacíos, errores y toasts.
import { Progress as BaseProgress } from '@base-ui/react/progress';
import { Toast } from '@base-ui/react/toast';
import type { ReactNode } from 'react';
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
  return (
    <BaseProgress.Root
      value={value}
      max={max}
      className={css['progress']}
      {...(valueText && { getAriaValueText: () => valueText })}
    >
      <div className={css['progressHead']}>
        <BaseProgress.Label>{label}</BaseProgress.Label>
        {valueText && <span className={css['progressValue']}>{valueText}</span>}
      </div>
      <BaseProgress.Track className={css['progressTrack']}>
        <BaseProgress.Indicator className={css['progressFill']} />
      </BaseProgress.Track>
    </BaseProgress.Root>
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

function ToastList({ closeLabel }: { readonly closeLabel: string }) {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className={css['toast']}>
      <Toast.Content className={css['toastBody']}>
        <Icon name={toast.type === 'error' ? 'error' : 'check'} />
        <Toast.Title className={css['toastTitle']} />
        <Toast.Close className={css['toastClose']} aria-label={closeLabel}>
          <Icon name="close" size={14} />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

/** Envuelve la app: los toasts confirman algo que ya pasó ("Guardado hasta 1000 d.C."). */
export function ToastProvider({
  closeLabel,
  children,
}: {
  readonly closeLabel: string;
  readonly children: ReactNode;
}) {
  return (
    <Toast.Provider>
      {children}
      <Toast.Portal>
        <Toast.Viewport className={css['toastViewport']}>
          <ToastList closeLabel={closeLabel} />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

/** Muestra un toast. Un error que pide una acción no va acá: va en un `Notice`. */
export function useToast(): (message: string, type?: 'done' | 'error') => void {
  const manager = Toast.useToastManager();
  return (message, type = 'done') => {
    manager.add({
      title: message,
      type,
      priority: type === 'error' ? 'high' : 'low',
    });
  };
}
