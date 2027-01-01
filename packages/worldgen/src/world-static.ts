// Mundo estático (docs/model.md §4): la salida del worldgen, función pura de (seed, parámetros,
// ENGINE_VERSION, contenido). No va al snapshot (se regenera); su hash va en la cabecera del
// `.wsim` y en el estado (un snapshot no se carga sobre otro mundo).
//
// v1 (P1.1): ráster, provincias, grafo de movimiento (tierra + estrechos), zonas marítimas y sus
// adyacencias. P3 agrega suelos, recursos, especies y deglaciación sin cambiar lo que ya existe.
import { hash, serialize } from '@ws/core';
import type { Deposits } from './deposits';

/** Parámetros del mundo (`WorldParams`, docs/model.md §4.1). */
export interface WorldParams {
  /** u32 (`seedFromString` si viene de texto). */
  readonly seed: number;
  /** Clave de `WorldSizes` (content). */
  readonly size: string;
  /** Clave de `MapTypes` (content). */
  readonly mapType: string;
  /** Fracción de tierra objetivo (fraction). */
  readonly landFraction: number;
}

/** Ráster por celda (`WorldRaster`, model §4.2). Índice i = y·width + x; fila 0 = polo norte. */
export interface WorldRaster {
  readonly width: number;
  readonly height: number;
  /** Lado de una celda (km): perímetro / ancho (el mundo es un cilindro, D6). */
  readonly cellKm: number;
  /** m sobre el nivel del mar; en tierra y lagos, la superficie (lagos a nivel de desborde). */
  readonly elevation: Float32Array;
  /** 0 tierra, 1 océano, 2 lago, 3 lago salado sin salida (`Water`). */
  readonly water: Uint8Array;
  /** celsius (media anual). */
  readonly temperature: Float32Array;
  /** Semiamplitud anual (celsius): la estación cálida está a media + amplitud. */
  readonly tempAmplitude: Float32Array;
  /** mm_per_year. */
  readonly precipitation: Float32Array;
  /** ratio [−1, 1]: (verano − invierno) / (verano + invierno). */
  readonly precipSeasonality: Float32Array;
  /** Índice de `Biomes` (content); 255 en el agua. La plataforma tiene el de cuando estuvo en seco. */
  readonly biome: Uint8Array;
  /** Cobertura vegetal (score [0, 255]). */
  readonly vegetation: Uint8Array;
  /** Índice de `Soils` (content); 255 en el agua (la plataforma, como `biome`). */
  readonly soil: Uint8Array;
  /** Fertilidad natural del suelo (score [0, 255]). */
  readonly fertility: Uint8Array;
  /** m3_per_s. */
  readonly flow: Float32Array;
  /** Desagüe D8 (0–7) de tierra, lagos y plataforma que estuvo en seco; 255 sin desagüe. */
  readonly flowDir: Uint8Array;
  /** Orden de Strahler (count); 0 donde no hay río. */
  readonly riverOrder: Uint8Array;
  /** Parte de la celda que inundan las crecidas (score [0, 255]). */
  readonly floodplain: Uint8Array;
  /** Actividad volcánica y sísmica (score [0, 255]). */
  readonly volcanism: Uint8Array;
  readonly seismicity: Uint8Array;
  /** Hielo continental (score [0, 255]): sigue tapada mientras `meltedShare` × 255 sea menor. */
  readonly ice: Uint8Array;
  /**
   * id de provincia; 0 = agua. En la plataforma (océano con altura sobre el nivel de su año), la de
   * mientras estuvo en seco.
   */
  readonly province: Uint16Array;
  /** id de zona marítima (con el mar de hoy); 0 = tierra o lago. */
  readonly seaZone: Uint16Array;
}

/** Provincias de tierra (SoA). El índice es el id: ids 1..count, el 0 no se usa. */
export interface ProvinceStatic {
  readonly count: number;
  /**
   * Año en que la cubre el mar (P3.9); 0 = nunca. Las inundables llevan los ids más altos; su altura
   * media es negativa (respecto del mar de hoy).
   */
  readonly floodYear: Int32Array;
  /** km2 (de tierra; los lagos no son de ninguna provincia en P1). */
  readonly area: Float64Array;
  /** score [0, 1]. */
  readonly habitability: Float32Array;
  /** flag: toca el océano. */
  readonly coastal: Uint8Array;
  /** fraction. */
  readonly arableFraction: Float32Array;
  /** score [0, 1]. */
  readonly ruggedness: Float32Array;
  /** m. */
  readonly meanElevation: Float32Array;
  /** celsius. */
  readonly meanTemperature: Float32Array;
  /** mm_per_year. */
  readonly meanPrecipitation: Float32Array;
  /** Índice de `Biomes`. */
  readonly dominantBiome: Uint8Array;
  /** Índice de `Soils`: el que ocupa más tierra. */
  readonly soil: Uint8Array;
  /** Fertilidad media de la tierra cultivable (fraction). */
  readonly fertility: Float32Array;
  /** Parte de la superficie con piedra, con arcilla y bajo bosque (fraction). */
  readonly stone: Float32Array;
  readonly clay: Float32Array;
  readonly woodland: Float32Array;
  /** Bits de `WildSpecies`: qué especies domesticables viven acá. */
  readonly wildSpecies: Uint32Array;
  /** m3_per_s. */
  readonly maxRiverFlow: Float32Array;
  /** flag. */
  readonly navigableRiver: Uint8Array;
  /** Nombre provisorio (D80); P4 lo reemplaza con el de cada idioma. */
  readonly name: readonly string[];
  /** Lugar (`PlaceStatic`) de su río principal; 0 = sin un río con nombre. */
  readonly river: Uint16Array;
  /** Centroide en celdas del ráster (x con wrap). Puede caer en el agua. */
  readonly centroidX: Float32Array;
  readonly centroidY: Float32Array;
  /** Asiento: celda de tierra habitable cerca del centro (donde se dibujan sus ciudades). */
  readonly seatX: Float32Array;
  readonly seatY: Float32Array;
  /** degrees. */
  readonly centroidLat: Float32Array;
  readonly centroidLon: Float32Array;
}

/** Tipo de arista del grafo de provincias. */
export const EdgeKind = { land: 0, strait: 1 } as const;

/**
 * Grafo de movimiento entre provincias, en CSR por id: los vecinos de `p` son
 * `neighbors[offsets[p] .. offsets[p + 1])`, en orden creciente de id. Simétrico.
 */
export interface ProvinceGraph {
  /** Largo count + 2 (offsets[0] = offsets[1] = 0). */
  readonly offsets: Uint32Array;
  readonly neighbors: Uint32Array;
  /** `EdgeKind`. */
  readonly kind: Uint8Array;
  /** days: costo de referencia de ir de una provincia a la otra (M7). */
  readonly baseCost: Float32Array;
  /** km: frontera compartida (0 en los estrechos). */
  readonly borderLength: Float32Array;
}

export interface SeaZoneStatic {
  readonly count: number;
  /** km2. */
  readonly area: Float64Array;
  /** 1 = aguas costeras; 0 = océano abierto. */
  readonly coastal: Uint8Array;
  /** flag: la cruza un estrecho entre provincias (`EdgeKind.strait`). */
  readonly strait: Uint8Array;
  /** Lugar (`PlaceStatic`): el océano o mar al que pertenece. */
  readonly sea: Uint16Array;
}

/** Océanos, mares, cordilleras y ríos con nombre (SoA; índice = id, el 0 no se usa). */
export interface PlaceStatic {
  readonly count: number;
  readonly name: readonly string[];
  /** Índice de `PLACE_KINDS`. */
  readonly kind: Uint8Array;
  /** Dónde va el rótulo (celdas del ráster). */
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** km2; en los ríos, largo en km. */
  readonly size: Float32Array;
}

/** Adyacencias marítimas en CSR: provincia → zonas que toca (o que la cubrieron); zona → vecinas. */
export interface SeaGraph {
  /** Largo provincias + 2. */
  readonly provinceZonesStart: Uint32Array;
  readonly provinceZones: Uint16Array;
  /** Largo zonas + 2. */
  readonly zoneNeighborsStart: Uint32Array;
  readonly zoneNeighbors: Uint16Array;
}

export interface WorldStatic {
  readonly params: WorldParams;
  readonly raster: WorldRaster;
  readonly provinces: ProvinceStatic;
  readonly deposits: Deposits;
  readonly graph: ProvinceGraph;
  readonly seaZones: SeaZoneStatic;
  readonly seaGraph: SeaGraph;
  readonly places: PlaceStatic;
  /** hash64 de todo lo anterior (16 hex). */
  readonly hash: string;
}

export type WorldStaticData = Omit<WorldStatic, 'hash'>;

/** El mundo sin ráster: todo lo que usa la simulación. El ráster es del mapa y pesa casi todo. */
export type SimWorld = Omit<WorldStatic, 'raster'>;

export function simWorld(world: WorldStatic): SimWorld {
  const { raster: _raster, ...rest } = world;
  return rest;
}

type NumericArray =
  Float64Array | Float32Array | Uint32Array | Int32Array | Uint16Array | Uint8Array;

/** Todos los arrays del mundo en un orden fijo (hash, validación y transferencia). */
export function worldArrays(world: WorldStaticData): readonly [string, NumericArray][] {
  const { raster: r, provinces: p, deposits: d, graph: g, seaZones: s, seaGraph: sg } = world;
  const { places } = world;
  return [
    ['raster.elevation', r.elevation],
    ['raster.water', r.water],
    ['raster.temperature', r.temperature],
    ['raster.tempAmplitude', r.tempAmplitude],
    ['raster.precipitation', r.precipitation],
    ['raster.precipSeasonality', r.precipSeasonality],
    ['raster.biome', r.biome],
    ['raster.vegetation', r.vegetation],
    ['raster.soil', r.soil],
    ['raster.fertility', r.fertility],
    ['raster.flow', r.flow],
    ['raster.flowDir', r.flowDir],
    ['raster.riverOrder', r.riverOrder],
    ['raster.floodplain', r.floodplain],
    ['raster.volcanism', r.volcanism],
    ['raster.seismicity', r.seismicity],
    ['raster.ice', r.ice],
    ['raster.province', r.province],
    ['raster.seaZone', r.seaZone],
    ['provinces.floodYear', p.floodYear],
    ['provinces.area', p.area],
    ['provinces.habitability', p.habitability],
    ['provinces.coastal', p.coastal],
    ['provinces.arableFraction', p.arableFraction],
    ['provinces.ruggedness', p.ruggedness],
    ['provinces.meanElevation', p.meanElevation],
    ['provinces.meanTemperature', p.meanTemperature],
    ['provinces.meanPrecipitation', p.meanPrecipitation],
    ['provinces.dominantBiome', p.dominantBiome],
    ['provinces.soil', p.soil],
    ['provinces.fertility', p.fertility],
    ['provinces.stone', p.stone],
    ['provinces.clay', p.clay],
    ['provinces.woodland', p.woodland],
    ['provinces.wildSpecies', p.wildSpecies],
    ['provinces.maxRiverFlow', p.maxRiverFlow],
    ['provinces.navigableRiver', p.navigableRiver],
    ['provinces.river', p.river],
    ['provinces.seatX', p.seatX],
    ['provinces.seatY', p.seatY],
    ['provinces.centroidX', p.centroidX],
    ['provinces.centroidY', p.centroidY],
    ['provinces.centroidLat', p.centroidLat],
    ['provinces.centroidLon', p.centroidLon],
    ['deposits.province', d.province],
    ['deposits.cell', d.cell],
    ['deposits.resource', d.resource],
    ['deposits.quantity', d.quantity],
    ['deposits.accessibility', d.accessibility],
    ['provinceDeposits.start', d.start],
    ['graph.offsets', g.offsets],
    ['graph.neighbors', g.neighbors],
    ['graph.kind', g.kind],
    ['graph.baseCost', g.baseCost],
    ['graph.borderLength', g.borderLength],
    ['seaZones.area', s.area],
    ['seaZones.coastal', s.coastal],
    ['seaZones.strait', s.strait],
    ['seaZones.sea', s.sea],
    ['seaGraph.provinceZonesStart', sg.provinceZonesStart],
    ['seaGraph.provinceZones', sg.provinceZones],
    ['seaGraph.zoneNeighborsStart', sg.zoneNeighborsStart],
    ['seaGraph.zoneNeighbors', sg.zoneNeighbors],
    ['places.kind', places.kind],
    ['places.x', places.x],
    ['places.y', places.y],
    ['places.size', places.size],
  ];
}

/** Hash del mundo estático: parámetros + dimensiones + todos los arrays, en orden fijo. */
export function hashWorldStatic(world: WorldStaticData): string {
  const w = new serialize.ByteWriter();
  const { params, raster } = world;
  w.u32(params.seed);
  w.str(params.size);
  w.str(params.mapType);
  w.f64(params.landFraction);
  w.u32(raster.width);
  w.u32(raster.height);
  w.f64(raster.cellKm);
  w.u32(world.provinces.count);
  w.u32(world.seaZones.count);
  for (const name of [...world.provinces.name, ...world.places.name]) w.str(name);
  for (const [name, array] of worldArrays(world)) {
    w.str(name);
    w.u32(array.length);
    w.numeric(array, array.length);
  }
  return hash.hash64(w.finish());
}

/** Buffers de todos los arrays (para `postMessage` con transferencia, sin copia). */
export function transferables(world: WorldStaticData): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>();
  for (const [, array] of worldArrays(world)) {
    if (array.buffer instanceof ArrayBuffer) out.add(array.buffer);
  }
  return [...out];
}

/** Vecinos de una provincia (vista sin copia). */
export function neighborsOf(graph: ProvinceGraph, province: number): Uint32Array {
  return graph.neighbors.subarray(graph.offsets[province] ?? 0, graph.offsets[province + 1] ?? 0);
}

function fail(message: string): never {
  throw new Error(`WorldStatic: ${message}`);
}

/** Valida la forma del mundo (tamaños, ids, simetría del grafo). Lanza con el primer error. */
export function validateWorldStatic(world: WorldStaticData): void {
  const { raster: r, provinces: p, deposits: d, graph: g, seaZones: s, seaGraph: sg } = world;
  const cells = r.width * r.height;
  const n = p.count;
  if (!Number.isInteger(n) || n < 1 || n > 0xffff) fail(`provincias: count ${n}`);
  for (const [name, array] of worldArrays(world)) {
    const [part] = name.split('.');
    const want =
      part === 'raster'
        ? cells
        : part === 'provinces'
          ? n + 1
          : part === 'deposits'
            ? d.count + 1
            : part === 'provinceDeposits'
              ? n + 2
              : part === 'seaZones'
                ? s.count + 1
                : part === 'places'
                  ? world.places.count + 1
                  : array.length;
    if (array.length !== want) fail(`${name}: largo ${array.length} (esperado ${want})`);
  }
  for (const id of r.province) if (id > n) fail(`raster.province: id ${id} > ${n}`);
  for (const id of r.seaZone) if (id > s.count) fail(`raster.seaZone: id ${id} > ${s.count}`);
  for (let k = 1; k <= d.count; k++) {
    const p = d.province[k] ?? 0;
    if (r.province[d.cell[k] ?? 0] !== p)
      fail(`yacimiento ${k}: su celda no es de la provincia ${p}`);
    if (k < (d.start[p] ?? 0) || k >= (d.start[p + 1] ?? 0))
      fail(`yacimiento ${k}: fuera de orden`);
    if (!((d.quantity[k] ?? 0) > 0)) fail(`yacimiento ${k}: sin mineral`);
  }
  if (d.start[n + 1] !== d.count + 1) fail('yacimientos: el índice por provincia no cierra');
  if (p.name.length !== n + 1) fail(`provincias: ${p.name.length} nombres`);
  if (world.places.name.length !== world.places.count + 1) fail('lugares: faltan nombres');
  for (const id of [...p.river, ...s.sea])
    if (id > world.places.count) fail(`lugar ${id} > ${world.places.count}`);
  let flooded = 0;
  for (let k = 1; k <= n; k++) {
    if (r.province[(p.seatY[k] ?? 0) * r.width + (p.seatX[k] ?? 0)] !== k)
      fail(`provincia ${k}: su asiento está afuera`);
    if ((p.floodYear[k] ?? 0) !== 0) flooded++;
  }
  if (flooded === n) fail('provincias: el mar las cubre a todas');
  if (g.offsets.length !== n + 2) fail(`grafo: offsets de largo ${g.offsets.length}`);
  const edges = g.offsets[n + 1] ?? 0;
  for (const [name, array] of [
    ['neighbors', g.neighbors],
    ['kind', g.kind],
    ['baseCost', g.baseCost],
    ['borderLength', g.borderLength],
  ] as const) {
    if (array.length !== edges) fail(`grafo.${name}: largo ${array.length} (esperado ${edges})`);
  }
  for (let a = 1; a <= n; a++) {
    let prev = 0;
    for (let e = g.offsets[a] ?? 0; e < (g.offsets[a + 1] ?? 0); e++) {
      const b = g.neighbors[e] ?? 0;
      if (b < 1 || b > n || b === a) fail(`grafo: arista ${a}→${b} inválida`);
      if (b <= prev) fail(`grafo: vecinos de ${a} no crecientes`);
      prev = b;
      const back = neighborsOf(g, b).indexOf(a);
      if (back < 0) fail(`grafo: ${a}→${b} sin vuelta`);
      if (g.kind[(g.offsets[b] ?? 0) + back] !== g.kind[e])
        fail(`grafo: ${a}↔${b} de tipos distintos`);
      if (!((g.baseCost[e] ?? 0) > 0)) fail(`grafo: costo ${a}→${b} no positivo`);
    }
  }
  if (sg.provinceZonesStart.length !== n + 2) fail('seaGraph.provinceZonesStart: largo');
  if (sg.zoneNeighborsStart.length !== s.count + 2) fail('seaGraph.zoneNeighborsStart: largo');
}
