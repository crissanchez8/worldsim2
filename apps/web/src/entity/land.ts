// Resumen de los yacimientos de una provincia para la ficha: uno por recurso.
import { type Deposits, depositsOf } from '@ws/worldgen';

export interface ResourceSummary {
  /** Índice de `Resources`. */
  readonly resource: number;
  /** tons: suma de sus yacimientos. */
  readonly tons: number;
  /** score [0, 1]: la del más accesible, que es por donde se empieza. */
  readonly accessibility: number;
}

export function resourcesOf(deposits: Deposits, province: number): readonly ResourceSummary[] {
  const out: ResourceSummary[] = [];
  // Vienen en orden de recurso: los iguales están juntos.
  for (const id of depositsOf(deposits, province)) {
    const resource = deposits.resource[id] ?? 0;
    const tons = deposits.quantity[id] ?? 0;
    const accessibility = deposits.accessibility[id] ?? 0;
    const last = out.at(-1);
    if (last?.resource === resource) {
      out[out.length - 1] = {
        resource,
        tons: last.tons + tons,
        accessibility: Math.max(last.accessibility, accessibility),
      };
    } else out.push({ resource, tons, accessibility });
  }
  return out;
}

/** Hondura en palabras: tercios de la accesibilidad. */
export function depthOf(accessibility: number): 'shallow' | 'middle' | 'deep' {
  return accessibility >= 2 / 3 ? 'shallow' : accessibility >= 1 / 3 ? 'middle' : 'deep';
}
