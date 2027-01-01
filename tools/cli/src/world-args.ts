// Opciones de la línea de comandos que describen un mundo, comunes a `run`, `health` y `geo`.
import { DEFAULT_PARAMS, validateParams, type WorldParams, worldParams } from '@ws/worldgen';

/** Lo que se pidió del mundo, sin la semilla. */
export type WorldArgs = Partial<Omit<WorldParams, 'seed'>>;

/** Lee `--size --map --land --age --temp --rain`; lo que falta queda sin pedir. */
export function readWorldArgs(value: (flag: string) => string | undefined): WorldArgs {
  const number = (flag: string) => {
    const raw = value(flag);
    return raw === undefined ? undefined : Number(raw);
  };
  const given = {
    size: value('--size'),
    mapType: value('--map'),
    landFraction: number('--land'),
    worldAge: number('--age'),
    temperature: number('--temp'),
    rainfall: number('--rain'),
  };
  return Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined));
}

/** Un mundo completo y válido a partir de la semilla y de lo que se pidió. */
export function worldFrom(seed: number, given: WorldArgs): WorldParams {
  const params = worldParams({ seed, ...given });
  validateParams(params);
  return params;
}

/** El mundo en una línea; la edad y el clima, solo si no son los de siempre. */
export function describeWorld(p: WorldParams): string {
  const extra = [
    p.worldAge === DEFAULT_PARAMS.worldAge ? '' : ` · edad ${p.worldAge}`,
    p.temperature === DEFAULT_PARAMS.temperature ? '' : ` · temperatura ${p.temperature}`,
    p.rainfall === DEFAULT_PARAMS.rainfall ? '' : ` · lluvia ${p.rainfall}`,
  ];
  return `${p.size} · ${p.mapType} · tierra ${p.landFraction}${extra.join('')} · seed ${p.seed}`;
}
