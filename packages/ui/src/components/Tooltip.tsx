import { PreviewCard } from '@base-ui/react/preview-card';
import { Tooltip as Base } from '@base-ui/react/tooltip';
import type { ReactElement, ReactNode } from 'react';
import css from './Floating.module.css';

/** Separación entre el control y lo que flota (px). */
const OFFSET_PX = 6;

/**
 * Aclara un control que ya tiene nombre accesible. Nunca guarda información que no esté en otro
 * lado: con el dedo no aparece.
 */
export function Tooltip({
  text,
  children,
}: {
  readonly text: string;
  readonly children: ReactElement<Record<string, unknown>>;
}) {
  return (
    <Base.Root>
      <Base.Trigger render={children} />
      <Base.Portal>
        <Base.Positioner sideOffset={OFFSET_PX} className={css['tooltipLayer']}>
          <Base.Popup className={css['tooltip']}>{text}</Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

/** Tarjeta que aparece al pasar el mouse o enfocar un enlace (Escape la cierra). */
export function HoverCard({
  card,
  children,
}: {
  readonly card: ReactNode;
  readonly children: ReactElement<Record<string, unknown>>;
}) {
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger render={children} />
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={OFFSET_PX} className={css['popoverLayer']}>
          <PreviewCard.Popup className={css['card']}>{card}</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
