import type { ComponentPropsWithRef, MouseEvent, ReactNode } from 'react';
import css from './Entity.module.css';
import { Emblem } from './Emblem';
import { HoverCard } from './Tooltip';

/** Resumen de una entidad para la tarjeta que aparece al pasar el mouse o enfocar. */
export interface EntityPreview {
  readonly kind: string;
  readonly name: string;
  /** Estados: semilla de su bandera. */
  readonly emblemSeed?: number;
  /** Dos o tres datos, normalmente un `Facts`. */
  readonly facts: ReactNode;
}

export interface EntityLinkProps extends Omit<ComponentPropsWithRef<'a'>, 'href' | 'onClick'> {
  /** Ficha de la entidad: siempre es un enlace de verdad (se puede abrir en otra pestaña). */
  readonly href: string;
  /** Con un clic normal se queda en la vista (inspector); con ⌘ o Ctrl abre la ficha. */
  readonly onSelect?: () => void;
  readonly preview?: EntityPreview;
  readonly children: ReactNode;
}

/** Todo nombre del mundo es un enlace a su historia. */
export function EntityLink({ href, onSelect, preview, children, ...rest }: EntityLinkProps) {
  const link = (
    <a
      {...rest}
      href={href}
      className={css['link']}
      onClick={(e: MouseEvent) => {
        if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onSelect();
      }}
    >
      {children}
    </a>
  );
  if (!preview) return link;
  return (
    <HoverCard
      card={
        <div className={css['preview']}>
          <EntityHeader
            size="small"
            kind={preview.kind}
            name={preview.name}
            {...(preview.emblemSeed !== undefined && { emblemSeed: preview.emblemSeed })}
          />
          {preview.facts}
        </div>
      }
    >
      {link}
    </HoverCard>
  );
}

export interface EntityHeaderProps {
  readonly kind: string;
  readonly name: string;
  /** Situación ("activo", "absorbido en 554 a.C."). */
  readonly status?: string;
  /** Fecha a la que valen los datos. */
  readonly asOf?: string;
  readonly emblemSeed?: number;
  /** Símbolo del mapa, para lo que no es un estado. */
  readonly symbol?: ReactNode;
  readonly size?: 'small' | 'panel' | 'page';
}

const EMBLEM_WIDTH = { small: 30, panel: 45, page: 78 } as const;

export function EntityHeader({
  kind,
  name,
  status,
  asOf,
  emblemSeed,
  symbol,
  size = 'panel',
}: EntityHeaderProps) {
  const Name = size === 'page' ? 'h1' : size === 'panel' ? 'h2' : 'p';
  return (
    <header className={css['header']} data-size={size}>
      {emblemSeed !== undefined ? (
        <Emblem seed={emblemSeed} width={EMBLEM_WIDTH[size]} />
      ) : (
        symbol && <span className={css['symbol']}>{symbol}</span>
      )}
      <div>
        <Name className={css['name']}>{name}</Name>
        <p className={css['meta']}>
          <span>{kind}</span>
          {status && <span>{status}</span>}
          {asOf && <span>{asOf}</span>}
        </p>
      </div>
    </header>
  );
}
