// Parámetros del mundo (docs/model.md §4.1): rangos, valores neutros y los motivos por los que un
// mundo se rechaza. Los motivos llevan código y datos, no texto: la interfaz los traduce.
import { MapTypes, WorldSizes } from '@ws/content';

/** Parámetros del mundo (`WorldParams`, docs/model.md §4.1). */
export interface WorldParams {
  /** u32 (`seedFromString` si viene de texto). */
  readonly seed: number;
  /** Clave de `WorldSizes` (content). */
  readonly size: string;
  /** Clave de `MapTypes` (content). */
  readonly mapType: string;
  /** Fracción de tierra objetivo (fraction). */
  readonly landFraction: number;
  /** Edad del relieve (score [0, 1]): 0 = montañas recién levantadas; 1 = gastadas. */
  readonly worldAge: number;
  /** Desvíos globales de temperatura y de lluvia (score [−1, 1]; 0 = como la Tierra). */
  readonly temperature: number;
  readonly rainfall: number;
}

/**
 * Límites de cada parámetro continuo. Con menos tierra quedan uno o dos estados en todo el planeta;
 * con más, el interior es un solo desierto (D98).
 */
export const PARAM_RANGES = {
  landFraction: [0.1, 0.8],
  worldAge: [0, 1],
  temperature: [-1, 1],
  rainfall: [-1, 1],
} as const;
export type RangedParam = keyof typeof PARAM_RANGES;
const RANGED = ['landFraction', 'worldAge', 'temperature', 'rainfall'] as const;

/** Lo que vale cada parámetro si no se pide otra cosa. La tierra sugerida depende del tipo de mapa. */
export const DEFAULT_PARAMS = {
  size: 'medium',
  mapType: 'continents',
  worldAge: 0.5,
  temperature: 0,
  rainfall: 0,
} as const;

/**
 * Un mundo tiene historia si al menos `share` de sus provincias (fraction) son buenas para vivir:
 * habitabilidad (score [0, 1]) desde `habitability`. Con menos no nacen la agricultura ni los
 * estados (D98).
 */
export const HABITABLE_MINIMUM = { habitability: 0.3, share: 0.05 } as const;

/** Por qué no se puede usar un mundo. */
export type WorldProblem =
  | { readonly code: 'param'; readonly param: string; readonly value: string }
  | {
      /** Muy pocas provincias donde se puede vivir: no hay historia que contar. */
      readonly code: 'uninhabitable';
      readonly habitable: number;
      readonly minimum: number;
    };

/** Mundo rechazado a propósito (no es una falla del programa). */
export class WorldRejected extends Error {
  readonly problem: WorldProblem;
  constructor(problem: WorldProblem) {
    super(
      problem.code === 'param'
        ? `worldgen: parámetro inválido, ${problem.param} = ${problem.value}`
        : `worldgen: ${problem.habitable} provincias habitables (mínimo ${problem.minimum})`,
    );
    this.name = 'WorldRejected';
    this.problem = problem;
  }
}

/** Completa los parámetros que falten con los valores por defecto. */
export function worldParams(
  given: { readonly seed: number } & {
    readonly [K in Exclude<keyof WorldParams, 'seed'>]?: WorldParams[K] | undefined;
  },
): WorldParams {
  const mapType = given.mapType ?? DEFAULT_PARAMS.mapType;
  return {
    seed: given.seed,
    size: given.size ?? DEFAULT_PARAMS.size,
    mapType,
    landFraction:
      given.landFraction ?? MapTypes.rows.find((r) => r.key === mapType)?.defaultLandFraction ?? 0,
    worldAge: given.worldAge ?? DEFAULT_PARAMS.worldAge,
    temperature: given.temperature ?? DEFAULT_PARAMS.temperature,
    rainfall: given.rainfall ?? DEFAULT_PARAMS.rainfall,
  };
}

/** Efecto de la edad del relieve (ratio): de `young` a 1 en la edad media, y de ahí a `old`. */
export function atAge(
  effect: { readonly young: number; readonly old: number },
  age: number,
): number {
  const t = 2 * age - 1;
  return t < 0 ? 1 - t * (effect.young - 1) : 1 + t * (effect.old - 1);
}

/** Lanza `WorldRejected` si casi no hay provincias buenas. Las que quedan bajo el mar no cuentan. */
export function requireHabitable(habitability: Float32Array, floodYear: Int32Array): void {
  let dry = 0;
  let habitable = 0;
  for (let p = 1; p < habitability.length; p++) {
    if (floodYear[p] !== 0) continue;
    dry++;
    if ((habitability[p] ?? 0) >= HABITABLE_MINIMUM.habitability) habitable++;
  }
  const minimum = Math.ceil(dry * HABITABLE_MINIMUM.share);
  if (habitable < minimum) throw new WorldRejected({ code: 'uninhabitable', habitable, minimum });
}

/** Lanza `WorldRejected` si algún parámetro no sirve. */
export function validateParams(params: WorldParams): void {
  const reject = (param: keyof WorldParams) => {
    throw new WorldRejected({ code: 'param', param, value: String(params[param]) });
  };
  const { seed } = params;
  if (!(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)) reject('seed');
  if (!WorldSizes.rows.some((r) => r.key === params.size)) reject('size');
  if (!MapTypes.rows.some((r) => r.key === params.mapType)) reject('mapType');
  for (const key of RANGED) {
    const [lo, hi] = PARAM_RANGES[key];
    if (!(params[key] >= lo && params[key] <= hi)) reject(key);
  }
}
