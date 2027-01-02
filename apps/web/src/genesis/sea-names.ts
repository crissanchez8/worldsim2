// Nombres de océanos y mares sobre el planeta recién terminado (P3.12).
import { PLANET } from '@ws/worldgen';
import type { Point } from '../labels/geometry';
import { LabelSpace, type Measure, type PlacedLabel } from '../labels/place';
import type { GenesisNames } from './frames';

/** Cuerpos (px) y separación máxima entre letras (em): un océano se estira más que un mar. */
const SEA = { min: 13, max: 19, spread: 0.4 } as const;
const OCEAN = { min: 13, max: 24, spread: 0.9 } as const;
/** Inclinación máxima (rad): 40°. */
const TILT = 0.7;
/** Zona donde se busca lugar: parte del lado de la región (ratio) y extremos (px). */
const REACH = { share: 0.62, min: 60, max: 420 } as const;
/** La zona es más ancha que alta, como el texto (ratio). */
const FLATNESS = 1.5;
/** Aire hasta el borde del planeta (px). */
const MARGIN = 6;

/** Ubica los nombres en un planeta de `width` px; `title` arma el rótulo ("Mar Aru"). */
export function placeSeaNames(
  { seas, sea }: GenesisNames,
  width: number,
  measure: Measure,
  title: (name: string, ocean: boolean) => string,
): readonly PlacedLabel[] {
  const height = width / 2;
  const step = width / sea.width;
  const isSea = (x: number, y: number) =>
    sea.data[Math.floor(y / step) * sea.width + Math.floor(x / step)] === 1;
  const water: Point[] = [];
  for (let y = 0; y < sea.width / 2; y++) {
    for (let x = 0; x < sea.width; x++) {
      if (sea.data[y * sea.width + x]) water.push({ x: (x + 0.5) * step, y: (y + 0.5) * step });
    }
  }
  const space = new LabelSpace(
    measure,
    (p) => p.x > MARGIN && p.y > MARGIN && p.x < width - MARGIN && p.y < height - MARGIN,
  );
  const pxPerKm = width / PLANET.circumferenceKm;
  for (const s of [...seas].sort((a, b) => b.areaKm2 - a.areaKm2)) {
    const reach = Math.min(
      REACH.max,
      Math.max(REACH.min, Math.sqrt(s.areaKm2) * pxPerKm * REACH.share),
    );
    const at = { x: s.x * width, y: s.y * height };
    const points = water.filter((p) => Math.hypot(p.x - at.x, (p.y - at.y) * FLATNESS) < reach);
    space.along(
      'sea',
      title(s.name, s.ocean),
      { points, step, inside: isSea },
      { ...(s.ocean ? OCEAN : SEA), tilt: TILT, overflow: 0 },
    );
  }
  return space.labels;
}
