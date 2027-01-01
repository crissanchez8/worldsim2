// Cliente del Worker que dibuja la génesis. Es un adorno de la espera: si el navegador no puede
// dibujar en un Worker, no hay imágenes y la generación sigue igual.
import type { GenesisFrame } from './frames';
import { frameBuffers } from './frames';
import type { PaintRequest, PaintResponse } from './paint.worker';

/** Ancho máximo de las imágenes (px reales): una pantalla de doble densidad. */
const MAX_WIDTH = 1856;

export interface Painter {
  paint(frame: GenesisFrame): void;
  dispose(): void;
}

/** `widthPx`: ancho del planeta en la página. */
export function createPainter(
  widthPx: number,
  onPicture: (picture: PaintResponse) => void,
): Painter {
  const worker = new Worker(new URL('./paint.worker.ts', import.meta.url), {
    type: 'module',
    name: 'genesis',
  });
  const send = (message: PaintRequest, transfer: Transferable[] = []) => {
    worker.postMessage(message, transfer);
  };
  worker.onmessage = (event: MessageEvent<PaintResponse>) => {
    onPicture(event.data);
  };
  worker.onerror = (event) => {
    console.error(`génesis: no se pudo dibujar (${event.message})`);
  };
  const width = 2 * Math.round(Math.min(MAX_WIDTH, widthPx * window.devicePixelRatio) / 2);
  send({
    kind: 'start',
    width,
    dpr: width / widthPx,
    still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  return {
    paint: (frame) => {
      send({ kind: 'frame', frame }, frameBuffers(frame));
    },
    dispose: () => {
      worker.terminate();
    },
  };
}
