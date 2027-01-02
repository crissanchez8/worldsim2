# P3 · Checkpoint 1: relieve

Seis mundos medianos con las mismas semillas, antes (motor 0.1.3) y ahora (0.3.0). Para regenerar
los mapas a tamaño completo: `pnpm ws geo --seeds 30 --maps`.

| Mundo | Antes | Ahora |
|---|---|---|
| Continentes 1 | ![](img/continents-1-v1.jpg) | ![](img/continents-1-v2.jpg) |
| Continentes 4 | ![](img/continents-4-v1.jpg) | ![](img/continents-4-v2.jpg) |
| Pangea 2 | ![](img/pangaea-2-v1.jpg) | ![](img/pangaea-2-v2.jpg) |
| Pangea 5 | ![](img/pangaea-5-v1.jpg) | ![](img/pangaea-5-v2.jpg) |
| Archipiélago 3 | ![](img/archipelago-3-v1.jpg) | ![](img/archipelago-3-v2.jpg) |
| Archipiélago 6 | ![](img/archipelago-6-v1.jpg) | ![](img/archipelago-6-v2.jpg) |

## Medido en 30 mundos

| Criterio | Objetivo | Antes | Ahora |
|---|---|---|---|
| Tierra sobre 2.000 m | 5–20 % (Δ) | 9 de 30 | 30 de 30 |
| Ríos grandes en tramos rectos | ≤ 10 % (Δ) | 0 de 30 | 30 de 30 |
| Cordilleras en bordes que chocan | ≥ 70 % | 27 de 30 | 30 de 30 |
| Ríos que suben o no terminan | 0 | 30 de 30 | 30 de 30 |
| Bioma más común por fila | ≤ 55 % (Δ) | 0 de 30 | 1 de 30 (P3.3 y P3.4) |
| Provincia más grande / mediana | ≤ 8× | 29 de 30 | 28 de 30 (P3.10) |
| Provincias sin vecinos | ≤ 5 % | 30 de 30 | 27 de 30 (P3.10) |

Los umbrales marcados Δ son propuestas mías, a confirmar en este checkpoint.
