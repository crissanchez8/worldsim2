// Contenido del motor (docs/model.md §15). El hash de contenido va en la cabecera de snapshots y
// `.wsim`: un seed reproduce el mismo mundo solo con el mismo motor y el mismo contenido.
import { hash } from '@ws/core';
import { canonicalJson } from './canonical';
import type { ContentRow, ContentTable } from './table';
import { Biomes } from './tables/biomes';
import { Eras, Innovations, SettlementLevels } from './tables/knowledge';
import { Resources } from './tables/resources';
import { Laws, Strata } from './tables/society';
import { Soils } from './tables/soils';
import { WildSpecies } from './tables/species';
import { MapTypes, WorldSizes } from './tables/world';

export { canonicalJson } from './canonical';
export { ContentError, type ContentRow, type ContentTable, defineTable } from './table';
export { aridityOf, Biomes, type BiomeSite, classifyBiome } from './tables/biomes';
export { Eras, INNOVATION_STATS, Innovations, SettlementLevels } from './tables/knowledge';
export { Laws, Strata } from './tables/society';
export { DEPOSIT_ORIGINS, type DepositOrigin, Resources } from './tables/resources';
export { classifySoil, Soils, type SoilSite } from './tables/soils';
export {
  type Habitat,
  SPECIES_KINDS,
  SPECIES_USES,
  toleratesClimate,
  WildSpecies,
} from './tables/species';
export { Planets } from './tables/planets';
export { MapTypes, WorldSizes } from './tables/world';

/** Todas las tablas, en orden fijo (el del hash). Cada tabla nueva se agrega acá. */
export const CONTENT_TABLES: readonly ContentTable<ContentRow>[] = Object.freeze([
  WorldSizes,
  MapTypes,
  Biomes,
  Soils,
  Resources,
  WildSpecies,
  Strata,
  Laws,
  SettlementLevels,
  Innovations,
  Eras,
]);

/** Hash de 64 bits (16 hex) del JSON canónico de todas las tablas. */
export function contentHash(tables: readonly ContentTable<ContentRow>[] = CONTENT_TABLES): string {
  const doc = tables.map((t) => ({ name: t.name, rows: t.rows }));
  return hash.hash64(hash.utf8(canonicalJson(doc)));
}

export const CONTENT_HASH = contentHash();
