// Worldgen v2 (P3): pipeline determinista, sin plataforma (corre igual en el Worker de worldgen,
// en Node y en los tests). Cada etapa avisa su comienzo para la barra de progreso y muestra lo que
// dejó (la génesis de "Crear", P3.12).
import { MapTypes, WorldSizes } from '@ws/content';
import { computeBiomes, computeHabitability, localClimate } from './biomes';
import { computeClimate } from './climate';
import { computeDeposits } from './deposits';
import { PLANET } from './config';
import { nearestShore } from './crossings';
import { exposedShelf, extendRivers, iceCover } from './deglaciation';
import { assignFloodlands } from './floodlands';
import { type Links, provinceGraph, provinceLinks, seaGraph } from './graph';
import { computeHydrology } from './hydrology';
import { requireHabitable, validateParams, type WorldParams } from './params';
import { namePlaces } from './places';
import { assignProvinces, provinceStatics } from './provinces';
import { assignSeaZones, seaZoneStatics } from './seas';
import { computeSoils } from './soils';
import { computeSpecies, habitatShare, spreadToFloodlands } from './species';
import { buildTerrain, type TerrainSnapshot } from './terrain';
import {
  hashWorldStatic,
  type PlaceStatic,
  validateWorldStatic,
  type WorldRaster,
  type WorldStatic,
  type WorldStaticData,
} from './world-static';

export const WORLDGEN_STAGES = [
  'plates',
  'relief',
  'erosion',
  'climate',
  'hydrology',
  'biomes',
  'soils',
  'provinces',
  'floodlands',
  'resources',
  'seas',
  'graph',
  'places',
  'species',
  'hash',
] as const;
export type WorldgenStage = (typeof WORLDGEN_STAGES)[number];

/** Aviso de comienzo de etapa: índice en `WORLDGEN_STAGES` y total de etapas. */
export type WorldgenProgress = (stage: WorldgenStage, index: number, total: number) => void;

/** Lo que va dejando cada etapa, apenas está listo. */
export type WorldgenSnapshot =
  | TerrainSnapshot
  | { readonly stage: 'climate'; readonly raster: Pick<WorldRaster, 'precipitation'> }
  | {
      readonly stage: 'hydrology';
      readonly raster: Pick<WorldRaster, 'width' | 'height' | 'water' | 'flow' | 'flowDir'>;
    }
  | { readonly stage: 'biomes'; readonly raster: Pick<WorldRaster, 'biome'> }
  | { readonly stage: 'soils'; readonly raster: Pick<WorldRaster, 'fertility'> }
  | {
      readonly stage: 'provinces';
      readonly raster: Pick<WorldRaster, 'province'>;
      /** Provincias sobre el mar de hoy (count). */
      readonly count: number;
    }
  | { readonly stage: 'places'; readonly places: PlaceStatic };

/**
 * Mira el mundo mientras se genera (la génesis, `ws geo`). Recibe los campos de trabajo del motor:
 * copia lo que necesite y no los modifica.
 */
export type WorldgenInspector = (snapshot: WorldgenSnapshot) => void;

export function generateWorld(
  params: WorldParams,
  onProgress?: WorldgenProgress,
  inspect?: WorldgenInspector,
): WorldStatic {
  validateParams(params);
  const size = WorldSizes.byKey(params.size);
  const type = MapTypes.byKey(params.mapType);
  const g = { width: size.width, height: size.height };
  const cellKm = PLANET.circumferenceKm / size.width;
  let stageIndex = 0;
  const stage = (name: WorldgenStage) => {
    onProgress?.(name, stageIndex++, WORLDGEN_STAGES.length);
  };

  const terrain = buildTerrain(params, g, cellKm, type, stage, inspect);
  const { elevation } = terrain;

  stage('climate');
  const { wind, ...climate } = computeClimate(g, elevation, terrain.ocean, cellKm, params);
  const { temperature, precipitation } = climate;
  inspect?.({ stage: 'climate', raster: { precipitation } });

  stage('hydrology');
  const { navigable, ...rivers } = computeHydrology(
    params.seed,
    g,
    elevation,
    terrain.ocean,
    temperature,
    precipitation,
    cellKm,
  );
  const { water, flow } = rivers;
  const exposed = exposedShelf(elevation, water);
  extendRivers(g, elevation, water, exposed, flow, rivers.flowDir);
  inspect?.({ stage: 'hydrology', raster: { ...g, water, flow, flowDir: rivers.flowDir } });

  stage('biomes');
  const local = localClimate(params.seed, g, cellKm, climate);
  const { biome, vegetation } = computeBiomes(g, {
    elevation,
    water,
    climate,
    local,
    floodplain: rivers.floodplain,
    exposed,
  });
  const habitability = computeHabitability(g, elevation, water, biome, flow, exposed);
  inspect?.({ stage: 'biomes', raster: { biome } });

  stage('soils');
  const { arable, ...soils } = computeSoils(params.seed, g, cellKm, {
    elevation,
    water,
    climate,
    local,
    wind,
    biome,
    vegetation,
    floodplain: rivers.floodplain,
    volcanism: terrain.volcanism,
    geology: terrain.geology,
    exposed,
    worldAge: params.worldAge,
  });
  inspect?.({ stage: 'soils', raster: { fertility: soils.fertility } });

  stage('provinces');
  const shore = nearestShore(g, cellKm, water);
  const input = {
    elevation,
    water,
    biome,
    flow,
    flowDir: rivers.flowDir,
    shore,
    navigable,
    habitability,
    vegetation,
    ...soils,
    arable,
    temperature,
    precipitation,
  };
  const today = assignProvinces(params.seed, g, size.provinceTarget, cellKm, input);
  const { province } = today;
  const links = provinceLinks(g, cellKm, province, shore);
  inspect?.({ stage: 'provinces', raster: { province }, count: today.count });

  stage('floodlands');
  const flooded = assignFloodlands(params.seed, g, cellKm, {
    elevation,
    water,
    exposed,
    shore,
    links,
    ...today,
  });
  const { count, floodYear } = flooded;
  const { moveCost, ...provinces } = provinceStatics(g, cellKm, flooded.region, count, input, {
    exposed,
    dryAboveM: flooded.dryAboveM,
  });
  requireHabitable(provinces.habitability, floodYear);

  stage('resources');
  const deposits = computeDeposits(params.seed, g, cellKm, count, {
    elevation,
    water,
    climate,
    flow,
    soil: soils.soil,
    volcanism: terrain.volcanism,
    geology: terrain.geology,
    province,
  });

  stage('seas');
  const zones = assignSeaZones(params.seed, g, size.seaZoneTarget, cellKm, water, shore);
  const seaZones = seaZoneStatics(cellKm, zones.seaZone, zones.count, zones.coastal, links.straits);

  stage('graph');
  const { centroidX, centroidY, ruggedness } = provinces;
  const link = (l: Pick<Links, 'land' | 'straits'>, provinceCount: number) =>
    provinceGraph(g, cellKm, l, provinceCount, centroidX, centroidY, moveCost, ruggedness);
  const graph = link(
    {
      land: new Map([...links.land, ...flooded.borders]),
      straits: [...links.straits, ...flooded.straits],
    },
    count,
  );
  const seas = seaGraph(g, province, zones.seaZone, count, zones.count, flooded.region);

  stage('places');
  const { places, provinceNames, river, sea } = namePlaces(params.seed, g, cellKm, {
    water,
    elevation,
    flow,
    flowDir: rivers.flowDir,
    orogen: terrain.geology.orogen,
    oldOrogen: terrain.geology.oldOrogen,
    province,
    provinces,
    seaZone: zones.seaZone,
    zoneCount: zones.count,
  });
  inspect?.({ stage: 'places', places });

  stage('species');
  const share = habitatShare({ climate, local, province: flooded.region, area: provinces.area });
  const wildSpecies = spreadToFloodlands(
    graph,
    share,
    computeSpecies(
      params.seed,
      {
        climate,
        local,
        province,
        graph: link(links, today.count),
        width: g.width,
        cellKm,
        area: provinces.area.subarray(0, today.count + 1),
        centroidX,
        centroidY,
      },
      share,
    ),
  );

  stage('hash');
  const data: WorldStaticData = {
    params: { ...params },
    raster: {
      width: g.width,
      height: g.height,
      cellKm,
      elevation,
      ...rivers,
      ...climate,
      biome,
      vegetation,
      ...soils,
      volcanism: terrain.volcanism,
      seismicity: terrain.seismicity,
      ice: iceCover(g, temperature, climate.tempAmplitude, precipitation, water, exposed),
      province: flooded.painted,
      seaZone: zones.seaZone,
    },
    provinces: { ...provinces, floodYear, wildSpecies, name: provinceNames, river },
    deposits,
    graph,
    seaZones: { ...seaZones, sea },
    seaGraph: seas,
    places,
  };
  validateWorldStatic(data);
  return { ...data, hash: hashWorldStatic(data) };
}
