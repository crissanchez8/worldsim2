> Reporte de `pnpm ws health --seeds 30 --compare docs/phases/P01/health-baseline.json` (P2.4, paleta
> política provisoria). La columna "Antes" es la base de P1, de **10** seeds: las diferencias fuera de
> la paleta salen de comparar 30 seeds contra 10 (con las seeds 1–10 las medianas coinciden).

# Salud histórica · 30 seeds

Motor 0.1.3 · estado 0.1.3+15186f8acc4f4229 · 2026-10-21T13:13:06.514Z

**Invariantes:** ✅ ningún error en ninguna seed.

## Población mundial (Apéndice A, banda escalada por la tierra de cada mundo)

| Año | Banda Tierra | Mediana | Seeds dentro |
|---|---|---|---|
| 10000 a.C. | 1.0 M–10.0 M | 12.5 M | 16/30 |
| 5000 a.C. | 3.0 M–30.0 M | 154.6 M | 9/30 |
| 3000 a.C. | 8.0 M–60.0 M | 378.9 M | 7/30 |
| 1000 a.C. | 25.0 M–100.0 M | 459.5 M | 5/30 |
| 1 d.C. | 100.0 M–400.0 M | 460.7 M | 21/30 |
| 1000 d.C. | 150.0 M–450.0 M | 466.2 M | 22/30 |
| 1500 d.C. | 250.0 M–700.0 M | 478.0 M | 18/30 |
| 1800 d.C. | 500.0 M–1.40 B | 478.0 M | 0/30 |
| 1900 d.C. | 900.0 M–2.20 B | 478.0 M | 0/30 |

## Primeros hitos mundiales

| Hito | Ventana | Mediana | Dentro | Sin ocurrir |
|---|---|---|---|---|
| agriculture | 11000 a.C. – 6000 a.C. | 10848.5 a.C. | 13/30 | 0 |
| firstCity | 5500 a.C. – 2500 a.C. | 7524 a.C. | 3/30 | 3 |
| writing | 4500 a.C. – 1500 a.C. | 6853 a.C. | 2/30 | 3 |
| bronze | 4500 a.C. – 2000 a.C. | 7375 a.C. | 4/30 | 3 |
| iron | 2000 a.C. – 200 d.C. | 6468 a.C. | 3/30 | 3 |
| coinage | 1500 a.C. – 500 d.C. | 5946.5 a.C. | 3/30 | 4 |
| printing | 500 d.C. – 1700 d.C. | 5227 a.C. | 1/30 | 5 |
| gunpowder | 300 d.C. – 1500 d.C. | 4326 a.C. | 1/30 | 7 |
| oceanNavigation | 900 d.C. – 1700 d.C. | 2178 a.C. | 2/30 | 9 |

## Ritmo de reproducción (D48)

Duración a 1×: mediana **15.0 min** (rango 4.0–15.0); 1/30 seeds dentro de 9–11 min.

## Paleta política (P2.4, D63)

**Choques:** ✅ ningún par de polities vecinas por tierra con colores en choque, en ningún año de ninguna seed (K = 14, paleta provisoria).

**Estabilidad:** 92.6 % de las polities nunca cambia de color (peor seed: 90.0 %; objetivo ≥ 90.0 %) ✅.

| Métrica | Valor |
|---|---|
| Polities con color (total) | 7295 |
| Polities por cambios de color: 0 / 1 / 2 / 3+ | 6753 / 502 / 36 / 4 |
| Cambios de color (total; máx. de una polity) | 586; 3 |
| Sin slot libre: recoloreos de vecinos / sin resolver | 0 / 0 |
| Máximo de polities vecinas de una polity | 12 |
| Colorear la corrida entera (ms, mediana / máx.) | 36.6 / 80.3 |
| Rebobinar a un año (ms, mediana / máx.) | 0.064 / 0.160 |
| Provincias donde rebobinar ≠ hacia adelante | 0 |

| Seed | Polities | Nunca cambian | Cambios (máx.) | Choques | Vecinas máx. | Colorear (ms) | Huella |
|---|---|---|---|---|---|---|---|
| 1 | 256 | 94.5 % | 15 (2) | 0 | 8 | 41.1 | `b406748a` |
| 2 | 103 | 96.1 % | 4 (1) | 0 | 6 | 35.5 | `43168131` |
| 3 | 0 | 100.0 % | 0 (0) | 0 | 0 | 15.9 | `811c9dc5` |
| 4 | 253 | 94.5 % | 18 (3) | 0 | 9 | 36.5 | `19c01851` |
| 5 | 117 | 94.0 % | 7 (1) | 0 | 8 | 32.2 | `c728f560` |
| 6 | 249 | 91.6 % | 22 (2) | 0 | 9 | 46.4 | `fabd3ba2` |
| 7 | 239 | 92.9 % | 19 (2) | 0 | 8 | 45.5 | `aea05f6e` |
| 8 | 307 | 92.2 % | 27 (2) | 0 | 9 | 44.2 | `0cff4dee` |
| 9 | 265 | 90.2 % | 28 (2) | 0 | 12 | 38.6 | `c9c4af2f` |
| 10 | 271 | 92.3 % | 21 (1) | 0 | 9 | 47.6 | `42ff5d5a` |
| 11 | 9 | 100.0 % | 0 (0) | 0 | 3 | 18.9 | `5f87fdf9` |
| 12 | 271 | 92.6 % | 21 (2) | 0 | 11 | 45.6 | `d13029fd` |
| 13 | 223 | 91.5 % | 21 (2) | 0 | 9 | 80.3 | `c18e2c01` |
| 14 | 393 | 93.4 % | 29 (2) | 0 | 9 | 59.2 | `6c397083` |
| 15 | 296 | 91.9 % | 26 (3) | 0 | 9 | 42.8 | `295b35fa` |
| 16 | 412 | 92.0 % | 35 (2) | 0 | 10 | 41.9 | `2afd438e` |
| 17 | 295 | 92.5 % | 25 (2) | 0 | 10 | 34.1 | `253d5873` |
| 18 | 291 | 91.4 % | 28 (3) | 0 | 9 | 39.5 | `aeda7e75` |
| 19 | 32 | 96.9 % | 1 (1) | 0 | 3 | 26.5 | `7d9966d4` |
| 20 | 241 | 90.0 % | 25 (2) | 0 | 8 | 36.7 | `b12a06d8` |
| 21 | 355 | 94.4 % | 22 (2) | 0 | 9 | 41.6 | `7db98a76` |
| 22 | 164 | 93.3 % | 13 (2) | 0 | 8 | 29.0 | `316d8cca` |
| 23 | 113 | 92.0 % | 11 (2) | 0 | 8 | 29.5 | `c0ccdfa7` |
| 24 | 313 | 91.4 % | 29 (2) | 0 | 11 | 42.9 | `15c4b4f8` |
| 25 | 364 | 90.7 % | 35 (2) | 0 | 9 | 32.4 | `b084753e` |
| 26 | 202 | 94.1 % | 12 (1) | 0 | 9 | 29.2 | `abaf54c3` |
| 27 | 354 | 94.4 % | 20 (1) | 0 | 11 | 31.1 | `a78fe5ec` |
| 28 | 362 | 92.5 % | 30 (2) | 0 | 9 | 30.6 | `974679f9` |
| 29 | 314 | 92.4 % | 25 (2) | 0 | 8 | 27.2 | `186bd1b2` |
| 30 | 231 | 93.1 % | 17 (2) | 0 | 9 | 23.7 | `753726d0` |

## Métricas clave

| Métrica | Ahora | Antes |
|---|---|---|
| Fallos (seeds con errores) | 0 | 0 |
| Seeds con hegemón universal | 0 | 0 |
| Polities activas en el 1 d.C. (mediana) | 45 | 44 |
| Polities activas en 1500 (mediana) | 45 | 44 |
| Tierra con dueño en 1500 (mediana) | 77 % | 74 % |
| Urbanización en el 1 d.C. (mediana) | 13.5 % | 10.0 % |
| Guerras por seed (mediana) | 1350 | 962 |
| Duración media de las guerras (años) | 5.6 | 5.5 |
| Duración media de los reinados (años) | 31.4 | 31.5 |
| ms por año (mediana) | 2.54 | 2.41 |
| Worldgen (s, mediana) | 5.18 | 5.88 |
| Duración a 1× (min, mediana; D48: 10 ± 1) | 15.0 | 13.7 |
| Paleta: pares vecinos en choque (total) | 0 | — |
| Paleta: polities que nunca cambian de color | 93 % | — |
| Paleta: colorear la corrida (ms, mediana) | 36.6 | — |
| Población en 10000 a.C. (mediana) | 12.5 M | 10.3 M |
| Población en 5000 a.C. (mediana) | 154.6 M | 37.2 M |
| Población en 3000 a.C. (mediana) | 378.9 M | 93.1 M |
| Población en 1000 a.C. (mediana) | 459.5 M | 206.2 M |
| Población en 1 d.C. (mediana) | 460.7 M | 235.3 M |
| Población en 1000 d.C. (mediana) | 466.2 M | 302.5 M |
| Población en 1500 d.C. (mediana) | 478.0 M | 342.8 M |
| Población en 1800 d.C. (mediana) | 478.0 M | 360.2 M |
| Población en 1900 d.C. (mediana) | 478.0 M | 366.0 M |

## Eventos por tipo (mediana por seed)

| Tipo | Mediana |
|---|---|
| `battle.fought` | 7389 |
| `famine.ended` | 14775 |
| `famine.started` | 7015 |
| `innovation.invented` | 117 |
| `person.died` | 16346 |
| `polity.absorbed` | 113 |
| `polity.collapsed` | 103 |
| `polity.formed` | 261 |
| `ruler.succeeded` | 16616 |
| `settlement.declined` | 3 |
| `settlement.founded` | 1202 |
| `settlement.grew` | 2197 |
| `subsistence.shifted` | 1319 |
| `territory.changed` | 2164 |
| `treaty.signed` | 1350 |
| `war.declared` | 1351 |
| `war.ended` | 1350 |
