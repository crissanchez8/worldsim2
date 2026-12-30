// Genera `tokens.css` (custom properties) desde los tokens en TS (D61). El archivo va versionado y
// un test exige que esté al día: `pnpm --filter @ws/ui tokens` lo reescribe.
import { COLOR } from './color';
import { BIOME_COLOR, ERA_COLOR, MAP, RAMP, SERIES_COLOR } from './map';
import { POLITICAL_PALETTE } from './political';
import { CONTROL, LAYER, LAYOUT, MOTION, RADIUS, RULE, SHADOW, SPACE } from './shape';
import { FONT, MEASURE_CH, NUMERIC, TYPE } from './type';

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const px = (v: number) => (v === 0 ? '0' : `${v}px`);
const BASE_FONT_PX = 16;
const rem = (v: number) => `${v / BASE_FONT_PX}rem`;

type Lines = [string, string][];
const group = (prefix: string, values: object, format: (v: never) => string = String): Lines =>
  Object.entries(values).map(([k, v]) => [`${prefix}-${kebab(k)}`, format(v as never)]);

export function tokensCss(): string {
  const sections: [string, Lines][] = [
    ['Color de la interfaz', group('color', COLOR)],
    [
      'Mapa',
      [
        ...group('map-water', MAP.water),
        ['map-label-ink', MAP.label.ink],
        ['map-label-water', MAP.label.water],
        ['map-symbol-ink', MAP.symbol.ink],
        ['map-symbol-halo', MAP.symbol.halo],
        ['map-symbol-battle', MAP.symbol.battle],
        ...group('biome', BIOME_COLOR),
        ...group('era', ERA_COLOR),
        ...group('series', SERIES_COLOR),
        ...group('polity', POLITICAL_PALETTE.colors),
        ...Object.entries(RAMP).flatMap(([name, steps]) => group(`ramp-${name}`, steps)),
      ],
    ],
    [
      'Tipografía',
      [
        ...group('font', FONT),
        ...group('numeric', NUMERIC),
        ['measure', `${MEASURE_CH}ch`],
        ...Object.entries(TYPE).flatMap(([name, t]): Lines => [
          [
            `type-${kebab(name)}`,
            `${t.weight} ${rem(t.size)} / ${rem(t.line)} var(--font-${t.family})`,
          ],
          [`tracking-${kebab(name)}`, t.tracking === 0 ? '0' : `${t.tracking}em`],
        ]),
      ],
    ],
    [
      'Espacio y forma',
      [
        ...group('space', SPACE, px),
        ...group('radius', RADIUS, px),
        ...group('rule', RULE, px),
        ...group('control', CONTROL, px),
        ...group('shadow', SHADOW),
        ...group('layer', LAYER),
        ...group('layout', LAYOUT, px),
      ],
    ],
    [
      'Movimiento',
      [
        ...group('duration', MOTION.duration, (v: number) => `${v}ms`),
        ...group('easing', MOTION.easing),
      ],
    ],
  ];
  const body = sections
    .map(
      ([title, lines]) =>
        `  /* ${title} */\n${lines.map(([k, v]) => `  --${k}: ${v};`).join('\n')}`,
    )
    .join('\n\n');
  const still = Object.keys(MOTION.duration)
    .map((k) => `    --duration-${kebab(k)}: 0ms;`)
    .join('\n');
  return `/* GENERADO por \`pnpm --filter @ws/ui tokens\` desde src/tokens/*.ts (D61). No editar a mano. */
:root {
${body}
}

@media (prefers-reduced-motion: reduce) {
  :root {
${still}
  }
}
`;
}
