# P3 · Checkpoint 2: clima y biomas

Los mismos seis mundos medianos del checkpoint 1, con el motor 0.4.0. Para regenerar los mapas a
tamaño completo: `pnpm ws geo --seeds 30 --maps`. Para la comparación con la Tierra: `pnpm ws earth`.

| Mundo | Lluvia | Biomas |
|---|---|---|
| Continentes 1 | ![](img/continents-1-rain.jpg) | ![](img/continents-1-biome.jpg) |
| Continentes 4 | ![](img/continents-4-rain.jpg) | ![](img/continents-4-biome.jpg) |
| Pangea 2 | ![](img/pangaea-2-rain.jpg) | ![](img/pangaea-2-biome.jpg) |
| Pangea 5 | ![](img/pangaea-5-rain.jpg) | ![](img/pangaea-5-biome.jpg) |
| Archipiélago 3 | ![](img/archipelago-3-rain.jpg) | ![](img/archipelago-3-biome.jpg) |
| Archipiélago 6 | ![](img/archipelago-6-rain.jpg) | ![](img/archipelago-6-biome.jpg) |

## Medido en 30 mundos

| Criterio | Objetivo | Checkpoint 1 | Ahora |
|---|---|---|---|
| Bioma más común por fila | ≤ 55 % (D84) | 1 de 30 (mediana 61 %) | 22 de 30 (mediana 52 %) |
| Desierto cálido entre 15° y 35° | ≥ 70 % | sin comparar | 20 de 30: fallan las 10 pangeas |
| Ecuador más húmedo que el subtrópico | > 1 | sin comparar | 30 de 30 |
| Provincia más grande / mediana | ≤ 8× | 28 de 30 | 26 de 30 (P3.10) |
| Provincias sin vecinos | ≤ 5 % | 27 de 30 | 20 de 30 (P3.10) |
| Todo en verde | 27 de 30 | 1 de 30 | 11 de 30 |

## La Tierra con las mismas reglas

- **Lluvia:** 27 regiones, correlación 0,84 y error típico ×1,57. Los 48 parámetros generales se
  ajustaron contra esa misma lluvia: es un piso para cambios futuros, no una validación independiente.
- **Lo que sale mal:** el Congo, el este de EE. UU. y el Chaco, secos de más; el nordeste de Brasil y
  la Patagonia, húmedos de más; el Sahara llueve 179 mm en lugar de 39. El Mediterráneo aparece en
  California, Chile, Ciudad del Cabo, Lisboa y Esmirna, pero no en Roma ni Argel.
- **Bioma más común por fila en la propia Tierra:** 55–59 % (sin la Antártida). El límite de 55 %
  (D84) le pide a los mundos más variedad que la que da la Tierra.

## Decidido (D87)

Cristian aprobó los dos cambios el 2026-12-30 ("Apruebo, ambos límites"). La propuesta era:

1. **Bioma por fila:** subir el límite de 55 a 60 %, el valor de la Tierra. Pasarían 29 de 30.
2. **Desierto en pangeas:** en un continente tan grande el agua no llega al centro del ecuador y ahí
   también hay desierto (57–70 % en la franja, contra ≥ 79 % en los otros tipos). En la Pangea real los
   trópicos también eran secos en el Pérmico, según los estudios que se citan abajo. Propuesta: pedir
   ≥ 55 % solo en pangeas. Pasarían 29 de 30.

Con los dos cambios quedan 18 de 30 mundos en verde (medido con el motor 0.5.0). De los otros 12, 9 fallan solo en
provincias, que es la tarea P3.10.

Fuentes de la Pangea: [Parrish 1993](https://www.ldeo.columbia.edu/~polsen/cpcp/parrish_93_sm.pdf) ·
[Pangean megamonsoon](https://en.wikipedia.org/wiki/Pangean_megamonsoon). Leídas en extracto, no
completas; para el Triásico tardío hay evidencia de un oeste ecuatorial más húmedo.
