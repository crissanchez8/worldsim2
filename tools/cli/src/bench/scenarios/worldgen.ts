// Tiempo de generación del mundo mediano (P1.1), total y por etapa (P3.0). Tope propio de 12 s en
// Node (D76); el criterio de salida de P3 es ≤ 20 s en Chrome y Firefox.
// Una sola corrida: tarda unos segundos y la varianza es chica frente al presupuesto.
import { performance } from 'node:perf_hooks';
import { generateWorld, worldParams, type WorldStatic } from '@ws/worldgen';
import type { Metric } from '../report';

export function worldgenScenario(): { metrics: Metric[]; world: WorldStatic } {
  const stages: Metric[] = [];
  const t0 = performance.now();
  let current: { key: string; from: number } | undefined;
  const close = () => {
    if (!current) return;
    stages.push({ key: current.key, value: (performance.now() - current.from) / 1000, unit: 's' });
  };
  const world = generateWorld(
    worldParams({ seed: 1, size: 'medium', mapType: 'continents', landFraction: 0.3 }),
    (stage) => {
      close();
      current = { key: `worldgen.medium.${stage}`, from: performance.now() };
    },
  );
  close();
  const total: Metric = {
    key: 'worldgen.medium',
    value: (performance.now() - t0) / 1000,
    unit: 's',
  };
  return { metrics: [total, ...stages], world };
}
