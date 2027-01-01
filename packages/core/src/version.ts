/**
 * Versión del motor (semver). Un seed reproduce el mismo mundo solo dentro de la misma
 * versión del motor (DEVELOPMENT_PLAN §8.3). Se sube con cada cambio intencional del golden
 * de simulación o del mundo (BRIEF P1, P1.0): 0.1.0 = primer golden de simulación (P1.0);
 * 0.1.1 = worldgen v1 (P1.1); 0.1.2 = simulación v1 (P1.3); 0.1.3 = calibración con
 * `ws health` (P1.8); 0.3.0 = relieve, ríos y lagos por procesos físicos (P3.1, P3.2, P3.5);
 * 0.4.0 = clima con vientos y estaciones, y 14 biomas (P3.3, P3.4); 0.5.0 = suelos, yacimientos
 * y especies silvestres (P3.6, P3.7, P3.8); 0.6.0 = provincias por crestas y ríos, mares y nombres
 * (P3.10); 0.7.0 = el mar que sube: provincias que se inundan y su gente (P3.9); 0.8.0 = seis tipos
 * de mapa, y edad, temperatura y lluvia del mundo (P3.11); 0.9.0 = tierra cultivable calibrada
 * contra la Tierra (P3.14).
 */
export const ENGINE_VERSION = '0.9.0';
