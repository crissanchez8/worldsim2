// Datos reales para los gráficos de la galería: lee una historia grabada con
// `pnpm ws run --seed 1 --size medium --wsim out/gallery.wsim` y guarda una muestra cada 100 años.
//   pnpm --filter @ws/gallery data
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeWsim } from '@ws/history';

const STEP = 100;
const WAR_BIN = 500;
const root = new URL('../../../', import.meta.url);
const { data } = decodeWsim(new Uint8Array(readFileSync(new URL('out/gallery.wsim', root))));
const { population, polities, urbanization } = data.aggregates;
const START = -12000;
const yearOf = (k: number) => (START + k < 0 ? START + k : START + k + 1);
const ks: number[] = [];
/** La corrida termina en 1900 d.C. (índice 13.899). */
const LAST = 13_899;
for (let k = 0; k < LAST; k += STEP) ks.push(k);
ks.push(LAST);
const pick = (xs: ArrayLike<number>) => ks.map((k) => xs[k] ?? 0);
const urban = pick(urbanization);
const people = pick(population);
const wars: number[] = [];
data.events.forEach((year, i) => {
  const bin = Math.floor(i / WAR_BIN);
  wars[bin] = (wars[bin] ?? 0) + year.filter((e) => e.type === 'war.declared').length;
});
const out = {
  source: 'semilla 1, mundo mediano, continentes',
  years: ks.map(yearOf),
  rural: people.map((p, i) => Math.round(p * (1 - (urban[i] ?? 0)))),
  urban: people.map((p, i) => Math.round(p * (urban[i] ?? 0))),
  population: people.map(Math.round),
  polities: pick(polities),
  warBins: Array.from(wars, (_, i) => yearOf(i * WAR_BIN)),
  wars: Array.from(wars),
};
writeFileSync(new URL('../src/data/world.json', import.meta.url), JSON.stringify(out));
console.log(
  out.years.length,
  'muestras ·',
  out.wars.reduce((a, b) => a + b, 0),
  'guerras',
);
