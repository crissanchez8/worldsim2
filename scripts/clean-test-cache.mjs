// Borra la caché de módulos de Vitest antes de `turbo run test` (L-029). Los 13 procesos la
// comparten y, si quedó vieja, todos intentan borrarla al arrancar y alguno falla con ENOTEMPTY.
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cache = fileURLToPath(new URL('../node_modules/.vitest-cache', import.meta.url));
rmSync(cache, { recursive: true, force: true });
