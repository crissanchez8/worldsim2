// Lo que se abre sobre la pantalla: Popover (no bloquea) y Dialog (bloquea). Primero se prueba
// resolverlo en la misma superficie; un diálogo es el último recurso.
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Popover as BasePopover } from '@base-ui/react/popover';
import type { ReactElement, ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import buttonCss from './Button.module.css';
import css from './Floating.module.css';
import { cx } from '../cx';

const OFFSET_PX = 6;

export interface OverlayProps {
  /** Control que lo abre. */
  readonly trigger: ReactElement<Record<string, unknown>>;
  readonly title: string;
  readonly closeLabel: string;
  readonly children: ReactNode;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

const closeClass = cx(buttonCss['button'], buttonCss['quiet'], buttonCss['icon']);

export function Popover({
  trigger,
  title,
  closeLabel,
  children,
  open,
  onOpenChange,
}: OverlayProps) {
  return (
    <BasePopover.Root
      {...(open !== undefined && { open })}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={OFFSET_PX} align="end" className={css['popoverLayer']}>
          <BasePopover.Popup className={css['popover']}>
            <div className={css['head']}>
              <BasePopover.Title className={css['title']}>{title}</BasePopover.Title>
              <BasePopover.Close className={closeClass} aria-label={closeLabel}>
                <Icon name="close" />
              </BasePopover.Close>
            </div>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

export function Dialog({
  trigger,
  title,
  closeLabel,
  children,
  actions,
  cancelLabel,
  open,
  onOpenChange,
}: OverlayProps & {
  /** Botones del pie; el principal, al final. */
  readonly actions?: ReactNode;
  /** Con una acción que no se deshace, la salida también va con texto. */
  readonly cancelLabel?: string;
}) {
  return (
    <BaseDialog.Root
      {...(open !== undefined && { open })}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      <BaseDialog.Trigger render={trigger} />
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={css['backdrop']} />
        <BaseDialog.Popup className={css['dialog']}>
          <div className={css['head']}>
            <BaseDialog.Title className={css['title']}>{title}</BaseDialog.Title>
            <BaseDialog.Close className={closeClass} aria-label={closeLabel}>
              <Icon name="close" />
            </BaseDialog.Close>
          </div>
          {children}
          {actions && (
            <div className={css['actions']}>
              {cancelLabel && (
                <BaseDialog.Close
                  className={cx(buttonCss['button'], buttonCss['secondary'], buttonCss['regular'])}
                >
                  {cancelLabel}
                </BaseDialog.Close>
              )}
              {actions}
            </div>
          )}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
