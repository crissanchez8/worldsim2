// Mundos chicos de los tests, generados una sola vez por archivo.
import { generateWorld, type WorldParams, type WorldStatic } from './index';

const cache = new Map<string, WorldStatic>();
export function world(params: Partial<WorldParams> = {}): WorldStatic {
  const p: WorldParams = {
    seed: 1,
    size: 'small',
    mapType: 'continents',
    landFraction: 0.3,
    ...params,
  };
  const key = JSON.stringify(p);
  let w = cache.get(key);
  if (!w) {
    w = generateWorld(p);
    cache.set(key, w);
  }
  return w;
}
