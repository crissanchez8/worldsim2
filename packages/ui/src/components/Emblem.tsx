import type { ReactNode } from 'react';
import { type EmblemDesign, emblemDesign, type EmblemPattern } from '../emblem';

const DRAW: Record<EmblemPattern, (d: EmblemDesign) => ReactNode> = {
  bands: ({ charge, accent }) => (
    <>
      <path d="M0 7h30v6H0z" fill={charge} />
      <path d="M0 13h30v7H0z" fill={accent} />
    </>
  ),
  pales: ({ charge, accent }) => (
    <>
      <path d="M10 0h10v20H10z" fill={charge} />
      <path d="M20 0h10v20H20z" fill={accent} />
    </>
  ),
  cross: ({ charge }) => <path d="M8 0h5v7.5h17v5H13V20H8v-7.5H0v-5h8z" fill={charge} />,
  saltire: ({ charge }) => (
    <path
      d="M0 0h4l11 7.3L26 0h4v2.7L19 10l11 7.3V20h-4l-11-7.3L4 20H0v-2.7L11 10 0 2.7z"
      fill={charge}
    />
  ),
  canton: ({ charge }) => <path d="M0 0h14v10H0z" fill={charge} />,
  hoist: ({ charge }) => <path d="m0 0 14 10L0 20z" fill={charge} />,
  disc: ({ charge }) => <circle cx="15" cy="10" r="5.6" fill={charge} />,
  bend: ({ charge }) => <path d="M0 20v-5L22.5 0H30v5L7.5 20z" fill={charge} />,
  border: ({ field, charge }) => (
    <>
      <path d="M0 0h30v20H0z" fill={charge} />
      <path d="M4 4h22v12H4z" fill={field} />
    </>
  ),
  lozenge: ({ charge }) => <path d="m15 2 12 8-12 8-12-8z" fill={charge} />,
};

/** Bandera de una polity. Decorativa: el nombre va siempre al lado, en texto. */
export function Emblem({ seed, width = 30 }: { readonly seed: number; readonly width?: number }) {
  const design = emblemDesign(seed);
  return (
    <svg
      viewBox="0 0 30 20"
      width={width}
      height={(width * 2) / 3}
      aria-hidden="true"
      focusable="false"
      style={{ flex: 'none' }}
    >
      <path d="M0 0h30v20H0z" fill={design.field} />
      {DRAW[design.pattern](design)}
      <path d="M.5.5h29v19H.5z" fill="none" stroke="var(--color-ink)" strokeOpacity=".3" />
    </svg>
  );
}
