// Worker de `ws geo`: registra tsx (el monorepo corre TS sin build) y mide un mundo.
import { parentPort, workerData } from 'node:worker_threads';
import { register } from 'tsx/esm/api';

register();
const { runGeoSeed } = await import('./seed.ts');
parentPort?.postMessage(runGeoSeed(workerData.params, workerData.mapsDir));
