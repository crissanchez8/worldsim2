// Reporte de `ws geo`: qué criterios cumple cada mundo, medianas contra una línea base y, si se
// dibujaron, los mapas.
import { median } from '../health/report';
import { GEO_CHECKS, PASS_SHARE, passes } from './checks';
import type { GeoMetrics } from './metrics';
import { MAP_KINDS } from './maps';
import { type GeoResult, mapFile } from './seed';

export interface GeoReport {
  readonly engine: string;
  readonly size: string;
  readonly generatedAt: string;
  readonly results: readonly GeoResult[];
}

export function failedChecks(m: GeoMetrics): string[] {
  return GEO_CHECKS.filter((c) => c.test(m) === false).map((c) => c.key);
}

/** ¿La suite pasa? Al menos `PASS_SHARE` de los mundos con todo en verde. */
export function suitePasses(report: GeoReport): boolean {
  const ok = report.results.filter((r) => passes(r.metrics)).length;
  return ok >= Math.ceil(PASS_SHARE * report.results.length);
}

/** Medianas que se comparan entre corridas. */
const MEDIANS: readonly [string, (r: GeoResult) => number | null, (x: number) => string][] = [
  ['Tierra > 2.000 m', (r) => r.metrics.highland, (x) => `${(x * 100).toFixed(1)} %`],
  ['Altura mediana', (r) => r.metrics.medianElevationM, (x) => `${x.toFixed(0)} m`],
  [
    'Cordilleras en bordes convergentes',
    (r) => r.metrics.convergentRanges,
    (x) => `${(x * 100).toFixed(0)} %`,
  ],
  [
    'Costa sobre un borde de placa',
    (r) => r.metrics.coastOnBoundary,
    (x) => `${(x * 100).toFixed(0)} %`,
  ],
  ['Desierto cálido', (r) => r.metrics.desertShare, (x) => `${(x * 100).toFixed(1)} %`],
  ['Ríos rectos', (r) => r.metrics.straightRivers, (x) => `${(x * 100).toFixed(1)} %`],
  ['Tramo recto más largo', (r) => r.metrics.longestStraightKm, (x) => `${x.toFixed(0)} km`],
  ['Bioma más común por fila', (r) => r.metrics.rowBiome, (x) => `${(x * 100).toFixed(0)} %`],
  ['Lagos', (r) => r.metrics.lakes, (x) => x.toFixed(0)],
  ['Lagos sobre la tierra', (r) => r.metrics.lakeShare, (x) => `${(x * 100).toFixed(1)} %`],
  ['Provincias', (r) => r.metrics.provinces, (x) => x.toFixed(0)],
  ['Ríos grandes en frontera', (r) => r.metrics.riverBorder, (x) => `${(x * 100).toFixed(0)} %`],
  ['Tierra en frontera', (r) => r.metrics.anyBorder, (x) => `${(x * 100).toFixed(0)} %`],
  ['Fertilidad de lo cultivable', (r) => r.metrics.fertility, (x) => `${(x * 100).toFixed(0)} %`],
  ['Provincias con hierro', (r) => r.metrics.ironShare, (x) => `${(x * 100).toFixed(0)} %`],
  ['Provincias con estaño', (r) => r.metrics.tinShare, (x) => `${(x * 100).toFixed(1)} %`],
  ['Minerales distintos', (r) => r.metrics.minerals, (x) => x.toFixed(0)],
  ['Especies silvestres', (r) => r.metrics.species, (x) => x.toFixed(0)],
  ['Provincias sin especies', (r) => r.metrics.barrenShare, (x) => `${(x * 100).toFixed(0)} %`],
  ['Worldgen', (r) => r.worldgenMs / 1000, (x) => `${x.toFixed(2)} s`],
];

/** Mediana con su formato; "—" si ningún mundo la tiene (una línea base vieja, por ejemplo). */
function medianOf(report: GeoReport, [, f, show]: (typeof MEDIANS)[number]): string {
  const values = report.results
    .map((r) => f(r) as number | null | undefined)
    .filter((x): x is number => typeof x === 'number' && !Number.isNaN(x));
  return values.length === 0 ? '—' : show(median(values));
}

export function toMarkdown(report: GeoReport, baseline?: GeoReport): string {
  const { results } = report;
  const ok = results.filter((r) => passes(r.metrics)).length;
  const lines = [
    `# Salud geográfica · ${results.length} mundos (${report.size})`,
    '',
    `Motor ${report.engine} · ${report.generatedAt}`,
    '',
    `**${suitePasses(report) ? '✅' : '❌'} ${ok} de ${results.length} mundos con todo en verde** (objetivo: ${Math.ceil(PASS_SHARE * results.length)}).`,
    '',
    '| Criterio | Objetivo | Cumplen |',
    '|---|---|---|',
    ...GEO_CHECKS.map((c) => {
      const tests = results.map((r) => c.test(r.metrics)).filter((t) => t !== null);
      return `| ${c.label} | ${c.target} | ${tests.filter(Boolean).length} de ${tests.length} |`;
    }),
    '',
    `| Mediana | ${baseline ? `Antes (${baseline.engine}) | ` : ''}Ahora (${report.engine}) |`,
    `|---|---|${baseline ? '---|' : ''}`,
    ...MEDIANS.map((m) => {
      const before = baseline ? `${medianOf(baseline, m)} | ` : '';
      return `| ${m[0]} | ${before}${medianOf(report, m)} |`;
    }),
    '',
    `| Mundo | ${GEO_CHECKS.map((c) => c.label).join(' | ')} | s |`,
    `|---|${GEO_CHECKS.map(() => '---|').join('')}---|`,
    ...results.map((r) => {
      const cells = GEO_CHECKS.map(
        (c) => `${c.test(r.metrics) === false ? '❌ ' : ''}${c.show(r.metrics)}`,
      );
      return `| ${r.params.mapType} ${r.params.seed} | ${cells.join(' | ')} | ${(r.worldgenMs / 1000).toFixed(1)} |`;
    }),
    '',
  ];
  return lines.join('\n');
}

/** Página con los mapas de cada mundo (los PNG están en la misma carpeta). */
export function toHtml(report: GeoReport): string {
  const rows = report.results.map((r) => {
    const bad = failedChecks(r.metrics);
    const imgs = MAP_KINDS.map(
      (k) => `<img loading="lazy" src="${mapFile(r.params, k)}" alt="${k}">`,
    );
    return `<h2>${r.params.mapType} · ${r.params.seed} ${bad.length ? `<small>${bad.join(', ')}</small>` : ''}</h2><div>${imgs.join('')}</div>`;
  });
  return `<!doctype html><meta charset="utf-8"><title>ws geo</title><style>body{font:16px system-ui;margin:24px}div{display:grid;grid-template-columns:1fr 1fr;gap:8px}img{width:100%}small{font-weight:400}</style>${rows.join('')}`;
}
