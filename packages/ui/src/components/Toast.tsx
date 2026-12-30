// Confirma algo que ya pasó ("Guardado hasta 1000 d.C."). Archivo propio: trae Base UI (L-033).
import { Toast } from '@base-ui/react/toast';
import type { ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import css from './Feedback.module.css';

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
