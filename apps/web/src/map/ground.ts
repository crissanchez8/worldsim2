// El suelo visto desde la cámara en un instante: de px de la vista a puntos del mapa y de vuelta. Es una
// copia, así los rótulos se pueden calcular de a poco aunque la cámara siga moviéndose (D79).
import type { WorldRaster } from '@ws/worldgen';
import { sampleBilinear } from './wrap';

/** Un punto pegado al suelo: celdas del mapa (x sin envolver) y altura (m). */
export interface GroundPoint {
  readonly x: number;
  readonly z: number;
  readonly m: number;
}

export interface GroundView {
  /** Matriz de mundo a recorte y su inversa (4×4, por columnas). */
  readonly toClip: ArrayLike<number>;
  readonly fromClip: ArrayLike<number>;
  /** Posición de la cámara (celdas). */
  readonly eye: readonly [number, number, number];
  /** Altura en el mundo por metro (celdas). */
  readonly heightScale: number;
  /** Tamaño de la vista (px CSS). */
  readonly width: number;
  readonly height: number;
  /** Más lejos que esto no se ve (celdas). */
  readonly reach: number;
  readonly raster: Pick<WorldRaster, 'width' | 'height' | 'elevation'>;
}

/** Elemento de una matriz. */
const at4 = (matrix: ArrayLike<number>, i: number) => matrix[i] ?? 0;

/** Vueltas para encontrar la altura del suelo sobre el rayo (count). */
const REFINEMENTS = 3;

export class Ground {
  readonly view: GroundView;

  constructor(view: GroundView) {
    this.view = view;
  }

  /** Altura del suelo (m); el mar está a 0. */
  elevation(x: number, z: number): number {
    const { elevation, width, height } = this.view.raster;
    return Math.max(0, sampleBilinear(elevation, width, height, x, z));
  }

  /** Lo que se ve en ese px; null = cielo, niebla o más allá de los polos. */
  at(px: number, py: number): GroundPoint | null {
    const { fromClip: f, eye, heightScale, width, height, reach, raster } = this.view;
    const u = (px / width) * 2 - 1;
    const v = 1 - (py / height) * 2;
    // Dirección del rayo: el punto del plano lejano menos la cámara, en coordenadas homogéneas.
    const w = at4(f, 3) * u + at4(f, 7) * v + at4(f, 11) + at4(f, 15);
    const dx = at4(f, 0) * u + at4(f, 4) * v + at4(f, 8) + at4(f, 12) - eye[0] * w;
    const dy = at4(f, 1) * u + at4(f, 5) * v + at4(f, 9) + at4(f, 13) - eye[1] * w;
    const dz = at4(f, 2) * u + at4(f, 6) * v + at4(f, 10) + at4(f, 14) - eye[2] * w;
    if (dy >= 0) return null;
    let m = 0;
    for (let i = 0; ; i++) {
      const t = (m * heightScale - eye[1]) / dy;
      const x = eye[0] + dx * t;
      const z = eye[2] + dz * t;
      if (i === REFINEMENTS || heightScale === 0) {
        const away = Math.hypot(dx, dy, dz) * t;
        return away > reach || z < 0 || z > raster.height - 1 ? null : { x, z, m };
      }
      m = this.elevation(x, z);
    }
  }

  /** Px donde se ve un punto, en la copia del mapa más cercana; null si queda detrás de la cámara. */
  toScreen({ x, z, m }: GroundPoint): { readonly x: number; readonly y: number } | null {
    const { toClip: c, eye, heightScale, width, height, raster } = this.view;
    const wx = x + Math.round((eye[0] - x) / raster.width) * raster.width;
    const wy = m * heightScale;
    const w = at4(c, 3) * wx + at4(c, 7) * wy + at4(c, 11) * z + at4(c, 15);
    if (w <= 0) return null;
    const u = (at4(c, 0) * wx + at4(c, 4) * wy + at4(c, 8) * z + at4(c, 12)) / w;
    const v = (at4(c, 1) * wx + at4(c, 5) * wy + at4(c, 9) * z + at4(c, 13)) / w;
    return { x: ((u + 1) / 2) * width, y: ((1 - v) / 2) * height };
  }
}
