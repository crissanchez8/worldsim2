// Cuadros de la génesis (P3.12, D101), del lado del Worker de worldgen: de lo que deja cada etapa
// copia lo que hace falta para dibujarla, a media resolución. El motor no espera a nadie ni se
// entera: la huella es la misma con génesis o sin ella.
import { isLake, PLACE_KINDS, Water, type WorldgenInspector } from '@ws/worldgen';
import { carriedFlow, type RiverLine, traceRivers } from '../map/rivers';

/** Ancho de los cuadros (celdas): la mitad del mundo mediano; el planeta mide unos 900 px. */
const FRAME_WIDTH = 1024;
/** Cada cuánto se copia el relieve mientras se forma (ms): lo que dura un cuadro a la vista. */
const RELIEF_EVERY_MS = 350;
/** Río que se dibuja con el planeta entero a la vista (m3_per_s). */
const RIVER_FROM = 1500;
/** Ancho de la máscara del agua con la que se ubican los nombres (celdas). */
const MASK_WIDTH = 256;
/** Altura o profundidad desde la que una celda es "toda tierra" o "todo mar" (m), y el mínimo. */
const SHORE_FULL_M = 500;
const SHORE_LEAST = 0.3;

/** Un campo en una grilla de `width` × `width`/2. */
export interface Field<T extends Float32Array | Uint8Array | Uint16Array = Float32Array> {
  readonly width: number;
  readonly data: T;
}

export interface SeaName {
  readonly name: string;
  readonly ocean: boolean;
  /** Dónde va (fracción del ancho y del alto). */
  readonly x: number;
  readonly y: number;
  readonly areaKm2: number;
}

/** Lo que se ve en cada momento. `still`: también si se pidió menos movimiento. */
export type GenesisFrame =
  | {
      readonly act: 'plates';
      readonly still: true;
      readonly elevation: Field;
      readonly shore: Field;
      readonly boundaryKm: Field;
      readonly convergence: Field;
    }
  | {
      readonly act: 'mountains' | 'erosion';
      readonly still: boolean;
      readonly elevation: Field;
      readonly shore: Field;
    }
  | { readonly act: 'climate'; readonly still: true; readonly rain: Field }
  | {
      readonly act: 'rivers';
      readonly still: true;
      readonly shore: Field;
      readonly lake: Field;
      readonly rivers: readonly RiverLine[];
      /** Ancho de la grilla en la que están los ríos (celdas). */
      readonly riverWidth: number;
    }
  | { readonly act: 'biomes'; readonly still: true; readonly biome: Field<Uint8Array> }
  | { readonly act: 'soils'; readonly still: true; readonly fertility: Field }
  | {
      readonly act: 'provinces';
      readonly still: true;
      readonly province: Field<Uint16Array>;
      readonly count: number;
    };
export type GenesisAct = GenesisFrame['act'];

/** Los nombres llegan al final y van en otra capa, sobre el último cuadro. */
export interface GenesisNames {
  readonly act: 'names';
  readonly seas: readonly SeaName[];
  /** 1 = mar. */
  readonly sea: Field<Uint8Array>;
}
export type GenesisMessage = GenesisFrame | GenesisNames;

/** Cuántas celdas de lado entran en una del cuadro. */
const blockOf = (width: number, target: number) => Math.max(1, Math.floor(width / target));

/** Promedio por bloques hasta `target` celdas de ancho, multiplicado por `scale`. */
export function shrink(
  source: ArrayLike<number>,
  width: number,
  target = FRAME_WIDTH,
  scale = 1,
): Field {
  const f = blockOf(width, target);
  const w = width / f;
  const data = new Float32Array((w * w) / 2);
  const k = scale / (f * f);
  for (let y = 0, i = 0; y < w / 2; y++) {
    for (let x = 0; x < w; x++, i++) {
      let sum = 0;
      for (let dy = 0; dy < f; dy++) {
        const from = (y * f + dy) * width + x * f;
        for (let dx = 0; dx < f; dx++) sum += source[from + dx] ?? 0;
      }
      data[i] = sum * k;
    }
  }
  return { width: w, data };
}

/** Ancho de un ráster de mundo: siempre el doble que el alto. */
const widthOf = (raster: ArrayLike<number>) => Math.sqrt(raster.length * 2);

/** Una celda de cada bloque: los ids no se promedian. */
export function pick<T extends Uint8Array | Uint16Array>(
  width: number,
  target: number,
  source: T,
): Field<T> {
  const f = blockOf(width, target);
  const w = width / f;
  const data = new (source.constructor as new (n: number) => T)(w * (w / 2));
  for (let y = 0; y < w / 2; y++) {
    for (let x = 0; x < w; x++) data[y * w + x] = source[y * f * width + x * f] ?? 0;
  }
  return { width: w, data };
}

/**
 * Campo con signo que cruza el cero en la orilla: la costa sale suave aunque la grilla sea gruesa.
 * Sin `sea`, es mar lo que está bajo el nivel del mar.
 */
export function shoreField(elevation: ArrayLike<number>, sea?: Uint8Array): Float32Array {
  const out = new Float32Array(elevation.length);
  for (let i = 0; i < out.length; i++) {
    const m = elevation[i] ?? 0;
    const wet = sea ? sea[i] === 1 : m < 0;
    const far = Math.min(1, Math.max(SHORE_LEAST, SHORE_LEAST + (wet ? -m : m) / SHORE_FULL_M));
    out[i] = wet ? -far : far;
  }
  return out;
}

/**
 * Inspector del worldgen que arma los cuadros y los pasa a `send`. `now` (ms) solo decide cada cuánto
 * se copia el relieve mientras se forma.
 */
export function recordGenesis(
  send: (message: GenesisMessage) => void,
  now: () => number,
): WorldgenInspector {
  let last = -Infinity;
  let elevation: ArrayLike<number> = [];
  let sea = new Uint8Array();
  const relief = (source: ArrayLike<number>, width: number) => ({
    elevation: shrink(source, width),
    shore: shrink(shoreField(source), width),
  });
  return (s) => {
    switch (s.stage) {
      case 'plates': {
        const { grid, boundaryKm, convergence } = s.tectonics;
        send({
          act: 'plates',
          still: true,
          ...relief(s.elevation, grid.width),
          boundaryKm: shrink(boundaryKm, grid.width),
          convergence: shrink(convergence, grid.width),
        });
        last = now();
        return;
      }
      case 'relief':
      case 'erosion':
        if (!s.done && now() - last < RELIEF_EVERY_MS) return;
        last = now();
        elevation = s.elevation;
        send({
          act: s.stage === 'relief' ? 'mountains' : 'erosion',
          still: s.done,
          ...relief(s.elevation, s.grid.width),
        });
        return;
      case 'climate': {
        const { precipitation } = s.raster;
        send({ act: 'climate', still: true, rain: shrink(precipitation, widthOf(precipitation)) });
        return;
      }
      case 'hydrology': {
        const { width, water } = s.raster;
        sea = new Uint8Array(water.length);
        const lake = new Uint8Array(water.length);
        for (let i = 0; i < water.length; i++) {
          if (water[i] === Water.ocean) sea[i] = 1;
          else if (isLake(water[i])) lake[i] = 1;
        }
        send({
          act: 'rivers',
          still: true,
          shore: shrink(shoreField(elevation, sea), width),
          lake: shrink(lake, width),
          rivers: traceRivers({ ...s.raster, flow: carriedFlow(s.raster, RIVER_FROM) }, RIVER_FROM),
          riverWidth: width,
        });
        return;
      }
      case 'biomes': {
        const { biome } = s.raster;
        send({ act: 'biomes', still: true, biome: pick(widthOf(biome), FRAME_WIDTH, biome) });
        return;
      }
      case 'soils': {
        const { fertility } = s.raster;
        send({
          act: 'soils',
          still: true,
          fertility: shrink(fertility, widthOf(fertility), FRAME_WIDTH, 1 / 255),
        });
        return;
      }
      case 'provinces': {
        const { province } = s.raster;
        send({
          act: 'provinces',
          still: true,
          province: pick(widthOf(province), FRAME_WIDTH, province),
          count: s.count,
        });
        return;
      }
      case 'places': {
        const width = widthOf(sea);
        const { places } = s;
        const seas: SeaName[] = [];
        for (let p = 0; p < places.name.length; p++) {
          const kind = PLACE_KINDS[places.kind[p] ?? 0];
          const name = places.name[p];
          if (!name || (kind !== 'ocean' && kind !== 'sea')) continue;
          seas.push({
            name,
            ocean: kind === 'ocean',
            x: (places.x[p] ?? 0) / width,
            y: (places.y[p] ?? 0) / (width / 2),
            areaKm2: places.size[p] ?? 0,
          });
        }
        send({ act: 'names', seas, sea: pick(width, MASK_WIDTH, sea) });
        return;
      }
    }
  };
}

/** Buffers de un cuadro, para pasarlos entre hilos sin copiarlos. */
export function frameBuffers(message: GenesisMessage): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const add = (a: ArrayBufferView) => {
    out.push(a.buffer as ArrayBuffer);
  };
  for (const value of Object.values(message)) {
    if (typeof value === 'object' && 'data' in value) add((value as Field).data);
  }
  if (message.act === 'rivers') {
    for (const r of message.rivers) {
      add(r.x);
      add(r.z);
      add(r.flow);
    }
  }
  return out;
}
