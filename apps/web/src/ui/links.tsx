// Navegación dentro de un mundo: los parámetros del mundo viajan en la URL (P1.7), así que todo
// enlace interno conserva la búsqueda actual. Cambiarla regeneraría el mundo.
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { ButtonLink, type ButtonLinkProps } from '@ws/ui/components';
import type { MouseEvent, ReactNode } from 'react';
import type { EntityRef } from '../worker/sim-protocol';

/** Ruta de la ficha de una entidad. */
export function entityPath(ref: EntityRef): string {
  return `/mundo/resumen/${ref.kind}/${ref.id}`;
}

export function useWorldHref(): (path: string) => string {
  const search = useRouterState({ select: (s) => s.location.searchStr });
  return (path) => `${path}${search}`;
}

/** `href` de verdad (⌘ o Ctrl abren otra pestaña) y navegación sin recargar con un clic normal. */
function useWorldAnchor(path: string) {
  const navigate = useNavigate();
  const href = useWorldHref()(path);
  return {
    href,
    onClick: (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      void navigate({ href });
    },
  };
}

export function WorldLink({
  path,
  children,
}: {
  readonly path: string;
  readonly children: ReactNode;
}) {
  return <a {...useWorldAnchor(path)}>{children}</a>;
}

export function WorldButton({
  path,
  ...rest
}: Omit<ButtonLinkProps, 'href' | 'onClick'> & { readonly path: string }) {
  return <ButtonLink {...rest} {...useWorldAnchor(path)} />;
}
