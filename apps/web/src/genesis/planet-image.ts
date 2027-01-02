// Dibuja un planeta listo para `scripts/planet-images.mjs`. La app no lo usa: muestra los archivos.
import { Planets } from '@ws/content';
import { worldParams } from '@ws/worldgen';
import { createWorldgenClient } from '../worker/worldgen-client';
import { createPainter } from './painter';

export { Planets };

/** WebP en base64 del planeta `key` con la semilla 1, como se ve al terminar los biomas. */
export async function planetImage(key: string, width: number, quality: number): Promise<string> {
  const { key: _, ...knobs } = Planets.byKey(key);
  const client = createWorldgenClient();
  const picture = new Promise<ImageBitmap>((resolve) => {
    const painter = createPainter(width, ({ act, image }) => {
      if (act === 'biomes') resolve(image);
    });
    void client.generate(worldParams({ seed: 1, ...knobs }), undefined, (message) => {
      // Lo que viene después taparía los biomas antes de que se dibujen.
      if (message.act !== 'names' && message.act !== 'soils' && message.act !== 'provinces')
        painter.paint(message);
    });
  });
  const image = await picture;
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
