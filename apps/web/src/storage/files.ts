// Exportar e importar `.wsim` (P1.6, D51): el archivo es el mismo formato que se guarda.
import type { SavedWorld, WorldStore } from './world-store';

/** Descarga los bytes como archivo (acción del usuario: un botón). */
export function downloadFile(bytes: Uint8Array, name: string): void {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Nombre del archivo: semilla, tamaño y último año (sin caracteres raros). */
export function wsimName(seed: number, size: string, lastYear: number): string {
  return `worldsim2-${seed}-${size}-${lastYear < 0 ? `${-lastYear}bc` : `${lastYear}ad`}.wsim`;
}

/** Descarga un mundo guardado tal como está, aunque sea de otra versión del motor. */
export async function downloadSaved(store: WorldStore, w: SavedWorld): Promise<void> {
  const found = await store.load(w.id);
  if (found) downloadFile(found.file, wsimName(w.params.seed, w.params.size, w.lastYear));
}
