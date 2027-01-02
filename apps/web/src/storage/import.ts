// Importar un `.wsim` (P1.6): valida el archivo y arma sus metadatos para la lista de guardados.
// Módulo aparte: trae el lector del motor y "Crear" lo carga solo al importar (P1.9).
import { time } from '@ws/core';
import { decodeWsim, inspectWsim } from '@ws/history';
import { worldParams } from '@ws/worldgen';
import { isOutdated, type NewSavedWorld } from './world-store';

export type Imported =
  | { readonly kind: 'world'; readonly meta: NewSavedWorld }
  /** Es un `.wsim`, pero de otra versión del motor: no se puede abrir (D82). */
  | { readonly kind: 'outdated'; readonly engineVersion: string };

/** Lee un `.wsim` (falla si no lo es) y arma los metadatos para guardarlo en la lista. */
export function readImport(bytes: Uint8Array, savedAt: number): Imported {
  // Primero la cabecera: el contenido de otra versión puede no leerse.
  const { header } = inspectWsim(bytes);
  if (isOutdated(header)) return { kind: 'outdated', engineVersion: header.engineVersion };
  const { data } = decodeWsim(bytes);
  return {
    kind: 'world',
    meta: {
      params: worldParams(header.params),
      worldHash: header.worldHash,
      engineVersion: header.engineVersion,
      years: header.years,
      lastYear: time.addYears(data.startYear, Math.max(0, header.years - 1)),
      savedAt,
      size: bytes.length,
    },
  };
}
