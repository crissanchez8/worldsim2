# STATUS — dónde estamos

> Se actualiza al final de **cada** sesión de trabajo (handoff), aunque la fase no termine.
> Una sesión nueva lee esto después de `CLAUDE.md` y retoma desde "Próximo paso".

| | |
|---|---|
| **Última actualización** | 2027-01-01 |
| **Fase actual** | P3 — El planeta físico |
| **Estado** | 🧪 P3 terminada, esperando el checkpoint 4 y el OK de cierre de Cristian (checkpoints 1, 2 y 3 aprobados: D84, D87 y D101–D103) · [REPORT](phases/P03/REPORT.md) · [checkpoint 4](phases/P03/checkpoint-4.md) · [BRIEF](phases/P03/BRIEF.md) · P2 mergeada a `main` (PR #3, ebd43e8) |
| **Próximo paso** | Cristian revisa el checkpoint 4. Con su OK: subir la rama, abrir el PR, regenerar la base del bench del CI, medir Firefox y Safari en el preview y registrar el cierre en `decisions.md`. Después, P4 con `docs/prompts/P04-gente.md` |
| **Bloqueos** | Ninguno |
| **Repo** | https://github.com/crissanchez8/worldsim2 · `main` con P0, P1 y P2 mergeadas (PR #1, #2 y #3) · rama `phase/p03-planeta` (local) · producción en https://worldsim2.pages.dev |

## Fases

| Fase | Estado | BRIEF | REPORT | Cierre |
|---|---|---|---|---|
| P0 Fundaciones de arquitectura | ✅ cerrada | [BRIEF](phases/P00/BRIEF.md) | [REPORT](phases/P00/REPORT.md) | 2026-10-16 |
| P1 Rebanada vertical | ✅ cerrada | [BRIEF](phases/P01/BRIEF.md) | [REPORT](phases/P01/REPORT.md) | 2026-10-19 |
| P2 Dirección de diseño y DS | ✅ cerrada | [BRIEF](phases/P02/BRIEF.md) | [REPORT](phases/P02/REPORT.md) | 2026-12-29 |
| P3 El planeta físico | 🧪 en QA | [BRIEF](phases/P03/BRIEF.md) | [REPORT](phases/P03/REPORT.md) | — |
| P4 Gente y sustento | ⚪ | — | — | — |
| P5 Conocimiento | ⚪ | — | — | — |
| P6 Economía | ⚪ | — | — | — |
| P7 Estado y poder | ⚪ | — | — | — |
| P8 Fe | ⚪ | — | — | — |
| P9 Guerra y diplomacia | ⚪ | — | — | — |
| P10 Auge, caída y modernidad | ⚪ | — | — | — |
| P11 Memoria y relato | ⚪ | — | — | — |
| P12 Inmersión visual | ⚪ | — | — | — |
| P13 Publicación | ⚪ | — | — | — |

Leyenda: ⚪ pendiente · 📋 BRIEF en revisión · 🟢 en curso · 🧪 en QA · ✅ cerrada

## Handoff de la última sesión
- **2027-01-01 (sesión P3-1, P3.14 hecha; motor 0.9.0):**
  - **la población volvió al nivel de P2** corrigiendo la tierra cultivable, que estaba casi a la mitad de la que tiene la Tierra (D105). `ws earth` ahora la mide y un test la vigila. El ajuste de alturas no cambia (D106);
  - **30 planetas:** 28 en verde (se piden 27). **80 historias** (30 de continentes y 10 de cada otro mapa): 0 errores y 0 choques de color;
  - **una historia falla:** la pangea 8 no tiene estados en el año 1, porque la agricultura es un sorteo y salió tarde. Lo resuelve P4.4;
  - **tiempos:** mundo mediano en 9,4 s en Node y 8,3 s en Chrome; historia completa en 31 s, sin trabas. Bench dentro del presupuesto;
  - E2E de la web 15 de 16 (la que falla abre Firefox, L-012), galería 28 de 28, determinismo idéntico en Node y Chromium;
  - líneas base de P3 en `docs/phases/P03/`; la de `ws geo` del motor 0.1.3 pasó a `docs/phases/P02/`. `model.md` v1.2, REPORT, prompt de P4 y checkpoint 4 escritos;
  - **sin medir:** Firefox y Safari (Cristian, o el preview cuando se suba la rama). **Al subirla,** el bench del CI va a marcar una regresión contra la base de P1: hay que regenerarla desde el artefacto `bench-ci`.

- **2027-01-01 (sesión P3-1, P3.13 hecha):**
  - **el mapa 3D ya se ve como la maqueta aprobada (D102):** cinco modos con su leyenda, costas y fronteras sin escalones, y nombres de estados, mares, capitales, cordilleras, ríos y ciudades. Los nombres siguen el terreno al mover la cámara, no quedan debajo de un panel y cambian con el idioma;
  - **rendimiento en Chrome con GPU real, mundo mediano, doble densidad:** 60 fps y 0 tirones en el recorrido de 15 s. Arrastrando en el año 1000 con la historia corriendo a 2×, 1 cuadro perdido en 8 s, igual que sin nombres (D104). "Crear", 320 kB (tope 340);
  - **WebGL2** se ve igual que WebGPU en las dos vistas comparadas;
  - E2E nuevas del mapa 4 de 4 y galería 28 de 28. La E2E que falla acá abre Firefox, que no arranca en esta Mac (lo corre el CI). **Sin medir:** Firefox y Safari;
  - las E2E de la galería usan ahora el puerto 4179: compartían el de la web y una suite probaba el sitio de la otra (L-053);
  - **visto y no tocado:** los ríos tienen espinas cortas en diagonal, que vienen de la grilla del motor; a 640 px de ancho, las dos primeras fechas de la línea de tiempo se tocan;
  - el motor no cambió: sigue en 0.8.0 con las mismas huellas.

- **2027-01-01 (sesión P3-1, checkpoint 3 aprobado; P3.12 hecha):**
  - Cristian aprobó las dos maquetas (D101, D102). **El mapa de la app es 3D y sigue siéndolo** (D103): las maquetas planas definen colores, modos y nombres; los modelos 3D de ciudades, bosques y vida llegan en P12;
  - **"Crear" nueva:** seis planetas listos con su imagen, "Ajustar a mano" plegado y "A medida" cuando se toca un control;
  - **la génesis se ve mientras el motor trabaja:** placas, montañas, erosión, lluvia, ríos, biomas, suelos y provincias, con los nombres de los mares al final. Son los datos reales de cada etapa; el mundo sale idéntico con génesis o sin ella. Nunca demora la generación: si dos etapas llegan juntas, se saltea una;
  - **en Chrome con GPU real:** mundo mediano, 9,0 s desde el botón hasta que se abre; chico, 2,8 s; sin tareas largas en la página. "Crear", 317 kB de JS principal (tope 340);
  - las imágenes de los planetas se regeneran con `node apps/web/scripts/planet-images.mjs` (20 s). Hay que correrlo si cambia el worldgen;
  - E2E de "Crear" 5 de 5, galería 28 de 28, axe sin fallas a 1440, 640 y 375 px y en inglés. De 16 roturas a propósito se detectan 15; la otra solo quita un atajo de velocidad. **Sin medir:** Firefox;
  - `labels/` (ubicar y dibujar nombres sobre una curva) está hecho para reutilizarse en P3.13.

- **2027-01-01 (sesión P3-1, maquetas del checkpoint 3):**
  - dos páginas nuevas en la galería, `#/crear` y `#/atlas`, con datos reales del motor 0.8.0. Qué
    proponen y qué no prueban: [`phases/P03/checkpoint-3.md`](phases/P03/checkpoint-3.md);
  - **se frena acá:** P3.12 y P3.13 no se cablean sin el OK de Cristian;
  - determinismo del 0.8.0: Node y Chromium dan la misma huella en la corrida completa. En Chrome, el
    mundo mediano llega a 1900 en unos 35 s desde que se abre el link (una sola corrida, sin ventana).

- **2027-01-01 (sesión P3-1, P3.11 hecha):**
  - **seis tipos de mapa (motor 0.8.0, D97):** se suman continentes chicos, mar interior y costas fractales. Cada uno cambia placas, continentes y costa, no es un filtro;
  - **edad, temperatura y lluvia** en "Crear", en el link y en la CLI (`--age --temp --rain`), con palabras y unidades. Con los valores de siempre el planeta es idéntico al de 0.7.0 (4 de 4 mundos, 67 campos cada uno) y las 30 historias de continentes también; cambian solo las huellas (D99);
  - **un planeta donde casi no se puede vivir se rechaza** y dice cuántas provincias buenas hay, cuántas hacen falta y qué probar (D98). La tierra va ahora de 10 % a 80 %;
  - **mundos de otra versión:** no se abren ni se importan; se explican y se pueden exportar o borrar (D100);
  - **30 planetas medianos, cinco de cada tipo:** 28 de 30 con todo en verde (objetivo 27). Fallan mar interior 5 (desierto, 66 % y pide 70) y pangea 14 (cordilleras). Ningún criterio se aflojó. La lista de mundos no es la misma que antes: no compara con la línea base vieja;
  - **60 historias** (30 de continentes y 10 de cada tipo nuevo): 0 errores, 0 choques de color y 20 estados como mínimo en el 1 d.C. La población sigue fuera de la banda desde el 1500 (D83, D90). En los extremos de tierra, 2 de los mundos chicos probados no tenían estados en el 1 d.C.: la agricultura tarda por azar;
  - **hallazgo para P3.14:** el ajuste de alturas está al tope en 12 de 15 mundos y no llega a la tierra alta que pide (D99). Viene de P3.1;
  - **tiempo:** mundo mediano 9,55 s en Node (tope 12). "Crear", 300 kB (tope 340);
  - los tests nuevos se probaron con 33 roturas a propósito: se detectan todas (al principio, cuatro no: L-050);
  - E2E nuevo de "Crear" (3 de 3) y el de siempre, 5 de 6: la que falla abre Firefox, que no arranca acá (lo corre el CI). **Sin medir:** Firefox en 0.8.0, y Chrome con `measure-live`;
  - al subir la rama sigue pendiente regenerar la línea base del bench del CI. LEARNINGS L-049 y L-050. Rama sin subir.

- **2027-01-01 (sesión P3-1, P3.9 hecha):**
  - **el mar sube (motor 0.7.0, D75, D94–D96):** de −80 m en el 12.000 a.C. al nivel de hoy en el 500 a.C. Según el mundo, entre 116 y 318 provincias (3 a 11 % de la tierra inicial) quedan bajo el agua en su año;
  - **la gente se muda** a las provincias vecinas secas con su cultura y lo que sabe hacer. El asentamiento desaparece, la capital se muda y un estado sin tierra seca termina. En las corridas medidas nadie murió por la inundación;
  - **pueblos aislados:** unas 10 veces por historia el agua corta un paso de tierra con gente del otro lado. P4 lo usa para culturas e idiomas;
  - **se ve:** la costa y el hielo cambian con el año, también al rebobinar; los ríos llegan hasta la costa de entonces; hay eventos nuevos, con ícono, y la ficha dice "bajo el mar desde…". Revisado en Chrome en dos mundos y cuatro fechas;
  - **el hielo solo se dibuja:** no afecta a la población hasta P4 (D75). La curva del mar es aproximada (D94);
  - **30 mundos medianos:** 27 de 30 con todo en verde, igual que antes y con las mismas tres pangeas (5, 11 y 14);
  - **30 historias:** 0 errores, 0 choques de color y 25 estados como mínimo en el 1 d.C. La población cambia 7 % en el 10.000 a.C. y nada desde el 5000 a.C. (mediana semilla a semilla). Sigue pendiente la recalibración de P3.14 (D83, D90);
  - **tiempo:** mundo mediano **9,7 s** en Node (antes 11,3; tope 12). El ruido por filas y el montículo se reescribieron con los mismos bits. "Crear", 298 kB (tope 340);
  - los tests nuevos se probaron con 46 roturas a propósito: se detectan todas (al principio, seis no);
  - `pnpm check` en verde; determinismo Node = Chromium en la corrida completa; galería 25 de 25; E2E de la web 5 de 6 (la que falla abre Firefox, que no arranca acá: lo corre el CI). Una de las cinco se cortó por tiempo en la primera pasada, con la Mac en reposo, y pasó sola. **Sin medir:** tiempos en Chrome con GPU real en 0.7.0, y Firefox;
  - al subir la rama sigue pendiente regenerar la línea base del bench del CI. LEARNINGS L-046 a L-048. Rama sin subir.

- **2026-12-31 (sesión P3-1, P3.10 hecha):**
  - **provincias nuevas (motor 0.6.0, D91):** más chicas donde la tierra admite más gente, con fronteras que tienden a ríos grandes y crestas. Las islas chicas se suman a la costa cercana o forman archipiélagos;
  - **mares (D92):** aguas costeras y océano abierto por separado, y estrechos de hasta 100 km. La corriente por zona queda para cuando haya navegación;
  - **nombres provisorios (D93)** para provincias, mares, cordilleras y ríos. Se ven en la ficha, los eventos y el rótulo al pasar el mouse; las cordilleras, recién con los rótulos de P3.13;
  - ciudades, batallas y cámara usan el **asiento** de la provincia, siempre en tierra;
  - **el Worker de simulación ya no recibe el ráster:** 80 MB → 0,3 MB por mundo mediano;
  - **30 mundos medianos:** 27 de 30 con todo en verde (antes 18; objetivo 27). Provincias: 30 de 30 en sus dos criterios (antes 26 y 20). Fallan pangea 5 (bioma por fila), pangea 11 (desierto) y pangea 14 (cordilleras). Está justo en el objetivo: cualquier cambio del planeta obliga a repetirlo;
  - **30 historias:** 0 errores, 0 choques de color y todas con estados en el 1 d.C. (25 el mínimo);
  - **población:** igual que en 0.5.0 (12 semillas, 1 d.C.: +4 % en la mediana, 0 % semilla a semilla). Sigue pendiente la recalibración de P3.14 (D83, D90): en 1500 y 1900 ninguna de las 30 llega a la banda del Apéndice A;
  - **tiempo:** mundo mediano 11,3 s en Node (dos corridas; antes 9,7; tope 12). **Queda poco margen:** si P3.9 o P3.11 suman trabajo al worldgen, hay que optimizar antes. "Crear", 299 kB (tope 340);
  - determinismo Node = Chromium en la corrida completa; E2E de la web 5 de 6 (la que falla abre Firefox, que no arranca acá: lo corre el CI). **Sin medir:** Chrome con GPU real en 0.6.0 y Firefox;
  - los tests nuevos se probaron con 40 roturas a propósito: 37 se detectan; una no cambia el resultado y las otras dos solo cambian el hash fijo;
  - al subir la rama sigue pendiente regenerar la línea base del bench del CI. LEARNINGS L-044 y L-045. Rama sin subir.

- **2026-12-30 (sesión P3-1, checkpoint 2 aprobado; P3.6, P3.7 y P3.8 hechas):**
  - Cristian aprobó los dos límites de `ws geo` (D87);
  - **suelos (motor 0.5.0):** 14 clases por material, clima y edad, con fertilidad, laboreo y tierra cultivable; loess a sotavento de desiertos y hielo, limo en las llanuras de inundación;
  - **yacimientos:** cobre, estaño, hierro, oro, plata, carbón y sal según el origen de la roca, con toneladas y accesibilidad. Piedra, arcilla y madera, como parte de cada provincia (D88);
  - **23 especies silvestres** con clima propio y continente de origen; siempre hay un continente pobre en grandes mamíferos si hay más de uno (D89);
  - **se ven en la ficha de cada provincia** (D82): paisaje, suelo, materiales, yacimientos y especies. Todavía no afectan la historia, salvo la tierra cultivable;
  - **30 mundos medianos:** 18 de 30 con todo en verde (objetivo 27). De los 12 que faltan, casi todo es provincias (P3.10): 26 y 20 de 30 en sus dos criterios;
  - **la historia empeoró y queda pendiente (D90):** ≈ 14 % menos población en el 1 d.C. y ≈ 17 % menos en 1900, medido en 12 semillas nuevas contra el motor 0.4.0. En las semillas 1, 7 y 11 un continente queda además sin agricultura en el 1 d.C. Se recalibra en P3.14 (D83);
  - **historia** en 24 semillas: 0 errores, 0 choques de color y todas con estados en el 1 d.C. (6–120);
  - **tiempo:** mundo mediano 9,7 s en Node (tope 12); "Crear", 299 kB (tope 340);
  - determinismo Node = Chromium en la corrida completa; E2E de la web 5 de 6 (la que falla abre Firefox, que no arranca acá: lo corre el CI). **Sin medir:** Chrome con GPU real en 0.5.0 y Firefox;
  - los tests nuevos se probaron con 37 roturas a propósito: las 37 se detectan (al principio, 25);
  - al subir la rama sigue pendiente regenerar la línea base del bench del CI. LEARNINGS L-041 a L-043. Rama sin subir.

- **2026-12-30 (sesión P3-1, checkpoint 1 aprobado; P3.3 y P3.4 hechas; checkpoint 2 listo):**
  - Cristian aprobó el relieve, los tres umbrales y más tierra cerca de los polos (D84): pasó de ≈ 8 a ≈ 16 % más allá de 60°;
  - **clima nuevo (motor 0.4.0):** temperatura con interior de continente y corrientes; vientos en dos dimensiones; humedad en tres momentos del año, con sombra de lluvia, monzones y desiertos de costa oeste. **14 biomas** por aridez (D85), bordes irregulares y campo de vegetación;
  - **`ws earth`** (D86) compara el clima con la lluvia real en 27 regiones: correlación 0,84, error típico ×1,57. Los parámetros se ajustaron contra esa misma lluvia: es un piso, no una validación independiente;
  - **30 mundos medianos:** bioma por fila 61 → 52 % (cumplen 22 de 30, antes 1); 11 de 30 con todo en verde (antes 1). Las 10 pangeas fallan por desierto en el ecuador. Provincias: 26 y 20 de 30 (P3.10);
  - **para decidir (checkpoint 2):** la Tierra misma da 55–59 % de bioma por fila, sobre el límite de 55; y las pangeas tienen el centro del ecuador seco, como la real en el Pérmico;
  - **historia** en 12 semillas: 0 errores, 0 choques de color, todas con estados en el 1 d.C. (38–91). La semilla 1 inventa la agricultura en 5342 a.C. y no llega a tener ciudad: se ajusta con D83 al cerrar P3;
  - **tiempo:** mundo mediano 8,4 s en Node (tope 12); el clima, 0,8 s. `pnpm check` en verde; determinismo Node = Chromium en la corrida completa; E2E de la web 5 de 6 (la que falla abre Firefox, que no arranca acá: lo corre el CI). **Sin medir:** Chrome con GPU real en 0.4.0 y Firefox;
  - los tests nuevos se probaron con 25 roturas a propósito: las 25 se detectan (al principio, 15);
  - **limitaciones conocidas:** Congo, este de EE. UU. y Chaco secos de más; nordeste de Brasil y Patagonia húmedos de más; Roma y Argel no salen mediterráneas;
  - al subir la rama sigue pendiente regenerar la línea base del bench del CI. LEARNINGS L-039 y L-040. Rama sin subir.

- **2026-12-30 (sesión P3-1, P3.0, P3.1, P3.2 y P3.5 hechas; checkpoint 1 listo):**
  - **`ws geo`** mide N planetas contra los criterios de P3; línea base del motor 0.1.3 en `docs/phases/P02/geo-baseline.json`;
  - **planeta nuevo (motor 0.3.0):** placas y continentes separados, cordilleras, fosas, arcos de islas y volcanes; erosión a dos resoluciones con sedimento y deltas; lagos dulces y salados según lluvia y evaporación; orden de los ríos, navegabilidad y llanuras de inundación;
  - **30 semillas medianas** (antes → ahora): ríos rectos 27 → 5 %; tramo recto más largo 2.103 → 526 km; tierra sobre 2.000 m entre 5 y 20 % en 30 de 30 (antes 9); costa que copia un borde de placa 31 → 5 %. **Todavía 1 de 30 con todo en verde:** falta el bioma por fila (61 %, objetivo ≤ 55 %), que es P3.3 y P3.4. Provincias: 28 y 27 de 30 en sus dos criterios (P3.10);
  - **tiempo del mundo mediano:** 7,3 s en Node (tope 12) y 6,9 s en Chrome (tope 20). ADR-009;
  - **historia sobre los planetas nuevos** (12 semillas): 0 fallos, 0 choques de color, todos con agricultura después de ajustar su probabilidad (D83, provisoria);
  - el mapa abre sobre la región más habitable (antes podía abrir en el océano);
  - `pnpm check` en verde; determinismo Node = Chromium en la corrida completa; E2E de la web en Chromium 5 de 6 (la que falla abre Firefox). **Sin verificar:** Firefox, porque el de Playwright no arranca en esta máquina ("Could not find profile folder"); lo corre el CI al subir la rama;
  - **al subir la rama:** la línea base del bench del CI es la de P1 y el worldgen ahora tarda 1,9 veces más, a propósito; el CI corta en 2. Hay que regenerarla con el artefacto `bench-ci`;
  - **para decidir:** hay poca tierra cerca de los polos (3–14 % más allá de 60°), y eso deja poca tundra y hielo;
  - LEARNINGS L-036 a L-038. Rama `phase/p03-planeta`, sin subir.

- **2026-12-30 (sesión P3-1, apertura de P3):**
  - leídos los docs de arranque, el worldgen entero y lo que lo consume (mapa, "Crear", simulación); rama `phase/p03-planeta` creada desde `main`;
  - **`docs/phases/P03/BRIEF.md` escrito** (📋 en revisión), con el punto de partida medido en 18 mundos y 7 decisiones 🔶. BRIEF y STATUS quedan sin commitear hasta la aprobación;
  - **hallazgos:** la altura es inestable entre semillas (2–60 % de la tierra sobre 2.000 m); la erosión en TypeScript entra en tiempo, pero no arregla sola cordilleras ni costas, así que la tectónica va primero; el Worker de simulación recibe una copia del ráster (48 MB) que no usa;
  - **corrige al plan:** en el 12.000 a.C. el mar estaba cerca de −80 m, no de −120 (estimado desde dos fuentes); `troika-three-text` no dibuja bien con WebGPU según el foro de three.js;
  - **sin verificar:** el valor publicado del nivel del mar para el 12.000 a.C. y la licencia de los datos de lluvia de GPCP;
  - sin código en el repo: los scripts de medición eran descartables;
  - **próximo:** la respuesta de Cristian.

- **2026-12-29 (cierre de P2):** Cristian dio el OK de cierre, que confirma D74 (voz). CI en verde. El PR #3 salió de borrador y espera su revisión y merge. Sigue sin verificar Safari.
- **2026-12-28 (sesión P2-1, P2.10 hecha y P2.12 lista para el OK):**
  - Cristian aprobó el 🎨 checkpoint 3;
  - **`docs/design-system.md` v1.0:** voz es/en (D74: voseo e inglés de Estados Unidos), tabla AA y cómo agregar un componente;
  - **auditoría** con `impeccable`, `ui-ux-pro-max` y `frontend-design`: 8 problemas encontrados y corregidos (tabla en el REPORT §6). Los que más se notan: la app se puede usar con el zoom del navegador al 200 %, el mapa se acerca con + y −, y un gobernante ya no figura como heredero de sí mismo;
  - **QA:** `pnpm check` en verde (684 tests), E2E 11 de 11 en Chromium y Firefox, galería 25 de 25, bench sin regresiones, salud de 30 semillas igual a la línea base;
  - **hallazgo del motor, sin tocar:** hay el doble de finales de hambruna que de comienzos, porque los dos eventos usan umbrales de importancia distintos (P4);
  - **sin verificar:** Safari;
  - LEARNINGS L-035;
  - la rama `claude/p02-paleta-politica-504a22` sigue con un commit de docs sin integrar (044f2f7): espera el OK de Cristian.

- **2026-12-28 (sesión P2-1, P2.11 hecha):**
  - **toda la app usa el Design System:** crear, vista en vivo, inspector, resumen y ficha en dos columnas; `base.css` y los looks de prueba del mapa se borraron;
  - **mapa:** un solo aspecto (suizo) desde los tokens, frontera por zoom, y capitales, asentamientos y batallas con los símbolos del DS;
  - **accesibilidad:** axe en el E2E con 0 violaciones serias o críticas en crear, vivo, resumen y ficha; los atajos de una tecla se apagan en la ayuda;
  - **mediciones** (semilla 1 mediano, Chrome, los dos builds seguidos): corrida completa 18,84 → 19,07 s (+1,2%), 0 tareas largas en la corrida, misma huella política (56a799bc). Cuadro a 2560×1440: 1,1 → 1,7 ms; los símbolos no se distinguen del ruido;
  - **peso de "Crear":** archivo principal 299 kB (límite 340); todo el JS que baja, 499 → 518 kB; fuentes 47 kB (límite 120);
  - **pruebas:** E2E 11 de 11 en Chromium y Firefox (una omitida a propósito en Firefox), galería 25 de 25;
  - **cambia respecto de P1:** las listas de gobernantes y guerras pasan del inspector a la ficha; "Al final" se habilita con la historia ya vista entera; borrar un mundo pide confirmación; ←/→ mueven solo el tiempo;
  - **falta en P2:** Safari a mano (checkpoint 3), `ws health --seeds 30` y bench del cierre, P2.10 y P2.12;
  - **visto y no tocado:** de lejos las fronteras se ven escalonadas, porque siguen la grilla del mundo (P3.13 / P12); ríos en diagonal (P3);
  - LEARNINGS L-033 y L-034; L-029 arreglada de raíz;
  - la rama de la paleta (`claude/p02-paleta-politica-504a22`) tiene un commit de docs sin integrar (044f2f7), que choca en LEARNINGS: espera el OK de Cristian.

- **2026-12-28 (sesión P2-1, P2.5 a P2.9 hechas):**
  - **componentes** en `packages/ui` (`/components`, `/charts`, `/icons`, `/layout`): primitivos, datos, dominio, 3 gráficos sobre uPlot, íconos (Lucide), símbolos propios del mapa, emblema v1 y estructura de pantalla;
  - **galería** en `tools/gallery` (`pnpm --filter @ws/gallery dev`, `/tools/gallery/` en el preview): 17 páginas con datos reales de la semilla 1, tabla AA, 3 mundos en 3 fechas y dos pantallas completas (vista en vivo y ficha en dos columnas);
  - **pruebas:** 25 de Playwright (axe en las 17 páginas con 0 violaciones, más teclado), sumadas al CI;
  - **compuerta de peso (D60 → D73):** los controles simples son nativos; "Crear" sumaría ≈ 22 kB (≈ 320 de 340). Es una estimación: se confirma en P2.11;
  - la app **no cambió todavía**: sigue con la UI de P1 hasta la aprobación;
  - **para P2.11:** interruptor para apagar los atajos de una tecla (WCAG 2.1.4), `M` para los modos de mapa, "0 d.C." en los ejes, mayúscula inicial en "provincia 518 pasa…", guardia de colores literales;
  - LEARNINGS L-031 y L-032; L-029 volvió a pasar.

- **2026-12-27 (sesión P2-1, P2.3 y P2.4 hechas):**
  - **decisiones de Cristian:** C · Atlas suizo (D68), el nombre sigue siendo worldSim2 (D69), plugin `ui-ux-pro-max` completo + `frontend-design` para toda la UI (D70), merge de la paleta política (D71);
  - **merge** de `claude/p02-paleta-politica-504a22`: coloreo de grafo en vivo, al rebobinar, con archivo y con link; chequeo en `ws health`;
  - **tokens** en `packages/ui/src/tokens/` → `tokens.css` generado (`pnpm --filter @ws/ui tokens`): color con todos los pares AA probados, rampas y biomas aptos para daltonismo, tipografía con jerarquía de rótulos, espacio, capas y movimiento. Tests validados con 7 mutaciones;
  - **paleta política final** K = 12 (D72), medida sobre la tierra ya pintada: 0 choques en 30 mundos, 91,0% nunca cambia de color;
  - **mapa:** `?look=suizo` lee los tokens; los looks A y B se sacaron. Por defecto sigue el de P1 hasta P2.11;
  - **`docs/design-system.md`** v0.1;
  - **verificación:** `pnpm check` y E2E de Chromium en verde. El Firefox de Playwright no arranca en macOS 27.2 (L-012): lo cubre el CI;
  - LEARNINGS L-028 (medir la paleta como se ve) y L-029 (caché de Vitest);
  - **pendiente de P2.4:** la guardia de colores literales en `apps/web` va con P2.11, porque hoy `base.css` y `map/config.ts` están llenos;
  - **próximo:** P2.5. Fuentes a instalar: `@fontsource-variable/schibsted-grotesk` y `newsreader` 5.3.1 (46 kB en la primera carga).

- **2026-10-21 (sesión P2-1, P2.1 y P2.2 hechas):**
  - **P2.1:** `docs/design/research.md` (inventario de superficies, moodboard enlazado, anti-referencias con su regla, escenas, requisitos) y `docs/PRODUCT.md` (contexto estratégico que pide la skill `impeccable`);
  - **P2.2:**
    - `?look=` en el mapa (`apps/web/src/map/looks.ts` + `atlasTerrainMaterial`): renders reales de cada dirección; `p1` sigue igual por defecto;
    - asas `window.__mapDebug` (proyección) y `__live.frameData/names/timeline`;
    - workspace `tools/design` con portada, maquetas (vivo, inspector, ficha, atlas) y hoja por dirección, todo con datos reales de la semilla 1 en el 1000 d.C. (Mautu);
    - registro en `docs/phases/P02/direcciones.md` y capturas en `docs/phases/P02/img/`;
  - **crítica:** detector de `impeccable` con 0 hallazgos; revisión propia en secuencia (sin subagentes). Lo corregido está en `direcciones.md`;
  - **recomendación:** A · Grabado con las reglas de gráficos de C; B como alternativa para "mirar de noche";
  - **scope `design`** agregado a commitlint (maquetas en `tools/design`);
  - LEARNINGS L-025 (el worktree de la sesión paralela entraba en `prettier --check .`);
  - **sesión paralela** [P2.4 Paleta política](#local_f5fcba15-e73e-4830-b22a-c39ba064f456): trabaja en su worktree (rama `p02-paleta-politica`); se integra cuando termine;
  - **próximo:** la elección de Cristian (P2.3) → nombres → P2.4.

- **2026-10-21 (sesión P2-1, BRIEF aprobado):**
  - Cristian aprobó el BRIEF tal cual: D58–D67 registradas (D02-a…h como se recomendaron, dependencias nuevas, ficha en dos columnas) y sesión paralela para la paleta política (D63);
  - **próximo:** P2.1 y P2.2 acá; la paleta política en su propia sesión.

- **2026-10-19 (sesión P2-1, apertura de P2):**
  - leídos los docs de arranque del prompt de P2, las capturas y los wireframes de P1 y el código de la UI (`apps/web/src`, `map/colors.ts`, `map/config.ts`, `base.css`, E2E, lint de texto, fronteras); confirmado que P1 está ✅ cerrada (OK en `decisions.md`) y que el PR #2 ya está mergeado a `main` (653bcbb), aunque el handoff anterior lo daba como pendiente;
  - **`docs/phases/P02/BRIEF.md` escrito y presentado** (📋 en revisión):
    - tareas P2.1–P2.12 refinadas con el estado real; Δ: renders por dirección con `?look=`, maquetas en `tools/design`, galería en `tools/gallery`, axe en la galería y en el E2E, guardia de colores literales, presupuesto de peso de "Crear" y cierre P2.12;
    - 🔶 D02-a tres direcciones (Grabado, Observatorio, Atlas suizo; "Crónica iluminada" descartada) · D02-b un solo tema · D02-c Base UI · D02-d tokens en TS → `tokens.css` + CSS Modules · D02-e galería propia (Ladle trae Vite 6 y no publica desde 2025-11) · D02-f paleta política como vista derivada en el hilo principal · D02-g construir solo lo que tiene datos reales · D02-h marca en P2 e infraestructura en P13;
  - **hallazgo:** la ficha implementada en P1 quedó en una columna; el wireframe aprobado (D57) tiene dos. El BRIEF propone volver al wireframe (pregunta 4);
  - sin código ni commits: el BRIEF y este STATUS quedan sin commitear en `phase/p02-diseno` hasta la aprobación;
  - **próximo:** respuesta de Cristian → registrar la aprobación (D# nuevas) → P2.1.

- **2026-10-19 (sesión P1-2, cierre de P1):**
  - **checkpoint 1 (Cristian):**
    - primer cuadro en frío / recargando: Chrome 8,1 / 4,5 s, Firefox 12,2 / 6,6 s, Safari 9,8 / 20,9 s;
    - el worldgen queda ≤ 20 s en todos;
    - la recarga de Safari es una anomalía (worldgen 19 s, 5× más lento que en frío): se re-mide en P3;
  - **checkpoint 3:** Cristian: la simulación "está ok para empezar, aunque aún le queda". No reportó la comparación de huellas ni Safari en la página de determinismo; los cubren el E2E y el job `determinism`;
  - **cierre:** REPORT completo, casillas del BRIEF marcadas (queda abierta la duración a 1×, D56) y cierre registrado en `decisions.md`;
  - **próximo:** la revisión del PR #2 por Cristian y su merge a `main`; después, P2 con su prompt en una sesión nueva.

- **2026-10-17 (sesión P1-2, P1.10 preparada, sin cerrar):**
  - **spikes borrados (D52):** se cumplieron las condiciones (todo lo de D47 reescrito y el job `determinism` sobre el motor real). Se quitaron del workspace, del lint de fronteras, de ESLint, de `launch.json`, de CLAUDE.md y del README. Quedan en el tag `p00-spikes` (a2797f4), publicado en GitHub con el OK de Cristian (D52);
  - **`model.md` v1.1:** cambios D51, D53 y D55 marcados en sus filas, campos nuevos de P1, lo que no entró marcado ⏳, la historia como quedó (§14), §16 y §18;
  - **prompt de P2 refrescado:** estado de partida (pantallas y componentes a re-vestir, wireframes D57, color político provisorio, cómo sacar renders reales, `packages/ui` vacío, E2E por nombres accesibles) y trampas de P1 (lint de texto, L-024, rendimiento medido);
  - **REPORT de P1 en borrador:** tareas, desvíos, decisiones, métricas, evidencia, criterios de salida con lo pendiente marcado (checkpoint 3, base del runner), deuda y recomendaciones;
  - **pendiente para cerrar:**
    1. el resultado del checkpoint 3 en el REPORT;
    2. marcar las casillas del BRIEF;
    3. el OK de cierre en `decisions.md`;
  - **base del bench del runner hecha:** `docs/phases/P01/bench-baseline-ci.json` sale del artefacto `bench-ci` de la corrida de a2797f4 (AMD EPYC, todo dentro del presupuesto: 1,84 ms/año, estado completo 325 ms, worldgen 5,0 s) y el CI ya compara contra ella. Keyframe y `.wsim` miden lo mismo, byte por byte, que en el M1 Pro;

- **2026-10-17 (sesión P1-2, P1.9 hecha):**
  - **`ws bench` con el escenario `world-medium`** (medido antes de optimizar, como pide el BRIEF): corrida completa del mediano con la historia grabada; ms/año (prom y p95), costo de grabar, keyframe, `.wsim`, mapa y estado completo a la fecha y hash final;
  - **presupuestos absolutos** en el bench (el CI falla si se pasan): worldgen ≤ 20 s, ms/año ≤ 10 y p95 ≤ 25, mapa ≤ 16 ms, estado completo ≤ 500 ms, `.wsim` ≤ 20 MB. Los de tiempo se escalan por la calibración de la máquina (referencia M1 Pro); los tamaños ya no se normalizan;
  - **en Node (M1 Pro):** 1,43 ms/año (p95 2,1), grabar 0,25 ms/año, keyframe de 394 KB, `.wsim` de 5,7 MB, mapa 0,1 ms, estado completo 237 ms, worldgen 3,8 s; línea base en `docs/phases/P01/bench-baseline.json`;
  - **en el navegador** (`apps/web/scripts/measure-live.mjs`, build, mediano, link compartido):

    | | Chrome con GPU (WebGPU) | Firefox (WebGL2) |
    |---|---|---|
    | worldgen | 3,8 s | 6,6 s |
    | primer cuadro | 4,6 s | 7,5 s |
    | corrida a máx. hasta 1900 (presupuesto ≤ 3 min) | 20 s | 42 s |
    | rebobinar | 0,5 ms | 2 ms |
    | estado completo | 218 ms | 487 ms |
    | tareas largas durante la corrida | 0 | 0 |

    No hizo falta optimizar el motor;
  - **hallazgo:** con el Chromium de Playwright sin GPU (WebGL por software) el hilo principal se satura dibujando (21 s de tareas largas en 21 s), pero el perfil CDP da 98,7 % en código nativo y no en la app. Con GPU real no pasa. Por eso `measure-live` usa el Chrome instalado (`chrome`);
  - **web:**
    - las rutas del mundo se cargan a pedido: "Crear" baja 298 kB en lugar de 1,6 MB y el lector de `.wsim` se carga solo al importar;
    - el mapa no dibuja mientras está tapado por el resumen o una ficha;
    - el aviso de chunk grande queda en 1 MB, porque es three.js;
  - **CI:** el bench del runner incluye `world-medium` y sube `out/bench-ci.json` como artefacto `bench-ci`, para regenerar la base del runner al cerrar P1;
  - **riesgo:** en Firefox el estado completo a una fecha queda justo (487 ms frente a 500), porque su simulación es 2× más lenta. Si pesa, se pueden poner keyframes en memoria cada 50 años (el doble de memoria: ~27 MB en el mediano);
  - **próximo:** checkpoint 3 (Cristian) → QA gate y P1.10.

- **2026-10-17 (sesión P1-2, P1.7 hecha):**
  - **compartir:**
    - el botón "Compartir" abre un panel con el link (parámetros del mundo + `v=<versión del motor>`), copiar y las huellas: hash del mundo y hash del estado final, para comparar a ojo el mismo link en otro navegador;
    - abrir un link (`?v=`) regenera el mundo y simula todo a máx. con barra de progreso; al terminar queda en pausa al principio, con la huella final y "Reproducir desde el principio";
    - si la versión del link no es la del motor, se muestra un aviso;
  - **verificación:**
    - test de la sesión (avance rápido → pausa en k = 0 → tomar el control);
    - E2E: el link da la misma huella final que la corrida sin cortes (Chromium y Firefox); el mismo link en Firefox, abierto desde el test de Chromium, da la misma huella (`3b5328aa…` para la seed 7 del mundo chico, igual que Node); un link de otra versión avisa;
  - **CI:**
    - con el arreglo de P1.6 (la simulación no espera al mapa), el Firefox del runner ya pasa vivo y guardar/continuar;
    - el E2E de la UI fallaba por un `console.error` del mapa al no poder crear el renderer, y ahora ese fallo manejado va como aviso;
    - si el E2E falla, el CI sube `apps/web/test-results` como artefacto;
  - **Δ:** el modo "link compartido" lo marca `v=` en la URL. Los mundos abiertos desde "Crear" (sin `v`) se reproducen a 1× desde el principio, como antes;
  - **próximo:** checkpoint 3 con Cristian; después P1.9.

- **2026-10-17 (sesión P1-2, P1.6 hecha):**
  - **D57:** wireframes aprobados con las 3 recomendaciones (resumen durante la corrida hasta lo visto, ficha = inspector, mundos guardados en "Crear");
  - **UI v1** (`apps/web`), con TanStack Router, zustand, TanStack Virtual y uPlot (versiones con ≥ 2 semanas en el catálogo):
    - **rutas:** `/` crear (los links viejos `/?seed=…` redirigen), `/mundo?…` vivo, `/mundo/resumen` y `/mundo/resumen/$kind/$id`;
    - **crear:** parámetros, generación con progreso por etapa (el mundo pasa a la vista en vivo sin regenerarse), mundos guardados con cargar, exportar, importar `.wsim` y borrar;
    - **vivo:** barra superior (fecha y era, resumen, guardar, exportar, es/en), riel de modos de mapa y leyenda, inspector, y abajo los controles, la línea de tiempo y el teletipo (eventos ≥ 0,3 hasta la fecha; un clic selecciona y centra el mapa);
    - **inspector y ficha** (un solo componente, D57): provincia, asentamiento, estado, personaje, cultura y guerra "a la fecha", más el "¿Por qué?" a pedido (estado exacto en el Worker). La ficha muestra además los eventos de la entidad con sus causas enlazadas;
    - **resumen:** números clave, 3 gráficos (población, cantidad de estados, mayor estado) y listas virtualizadas por tipo, ordenables, hasta lo visto;
    - **atajos:** espacio, ←/→, 1–4, Esc; estados de carga, error y vacío; todo en es/en;
  - **motor:**
    - `explainProvince` / `explainPolity` en sim, atados por un test a las funciones de los sistemas;
    - el Worker manda un **registro de entidades** (nombres, fundación y fin, personas, guerras, títulos) en deltas cada 250 ms y atiende `inspect` con caché del estado reconstruido;
    - en el hilo principal hay un formateador de eventos (plantillas es/en con nombres) y un índice de gobernantes a la fecha (eventos `ruler.succeeded`, D50);
  - **verificación:**
    - tests de sim, history y web;
    - E2E en Chromium y Firefox, 6/6, incluido el recorrido crear → vivo → inspector con porqué → resumen → ficha → en, sin errores de consola y sin regenerar el mundo;
    - capturas `docs/phases/P01/img/p16-*.jpg`;
  - **Δ (para el REPORT):**
    - las columnas del resumen muestran valores a la fecha, no máximos históricos;
    - el botón "Compartir" llega con P1.7;
    - el porqué cubre los stats cuya base no depende del estado del año (rendimientos, alcance agrícola, difusión, fracción urbana base, fuerza, alcance); natalidad y mortalidad quedan fuera, porque su base usa el excedente de alimento del año, que no se guarda;
    - el porqué desde un archivo muestra "calculando…" sin porcentaje;
    - una historia de otra versión no trae registro, así que los nombres caen en "estado 12";
    - la simulación arranca cuando el mundo existe, sin esperar al mapa: un fallo del mapa (sin WebGL) es un aviso y la historia sigue. Lo destapó el E2E en el Firefox del CI, donde el mapa no llegaba al primer cuadro y la simulación nunca arrancaba;
  - **riesgos y hallazgos:**
    - el mapa sigue dibujando debajo del resumen y de las fichas (costo: P1.9);
    - el bundle supera los 500 kB (three + motor: P1.9);
    - en la simulación, durante el año de la sucesión el heredero puede ser el mismo que el titular (se nota en el porqué de un personaje): anotar para P7;
  - LEARNINGS L-024 (`useTranslation` cambia `i18n` al cambiar de idioma: regeneraba el mundo);
  - **próximo:** P1.7 Compartir v1.

- **2026-10-17 (sesión P1-2, después de P1.5):**
  - **D56:** el ritmo de D48 queda como está; el objetivo de 10 ± 1 min se mide después de calibrar la simulación en P4/P5, y en el cierre de P1 ese criterio figura como no cumplido, con su causa;
  - **wireframes 🎨 de P1.6** en `docs/phases/P01/wireframes/` (`index.html` + 4 PNG): crear mundo, vista en vivo, resumen v1 y ficha genérica, de baja fidelidad (se aprueba la estructura, no el aspecto), con el mapa de pantallas y 3 preguntas de estructura (resumen durante la corrida, ficha = inspector, mundos guardados en "crear");
  - **próximo:** el OK de Cristian sobre los wireframes → P1.6 (router, crear, vivo con inspector y teletipo, resumen con listas y gráficos).

- **2026-10-17 (sesión P1-2, P1.5 hecha):**
  - **Worker de simulación** (`apps/web/src/worker/sim-*`):
    - simula por tandas de 16 ms y cede con un `MessageChannel` propio; protocolo tipado; motor `SimEngine` separado del `onmessage` y probado en Node;
    - graba la historia y manda lotes transferibles: `History.viewData` / `drain` / `append`; el hilo principal arma un espejo sin keyframes completos y reproduce desde ahí (D49);
    - estado completo a una fecha y guardado (`.wsim`) a pedido;
  - **reloj por era** (`PlaybackClock`, `PLAYBACK` en `packages/history`): cada año dura 1/ritmo de la era dominante, con transición suave (τ = 3 s) y piso de 15 min (D48); con fechas tipo Tierra da 9,6 min, como la tabla de D01-a;
  - **director:** pausa, 1×, 2×, 4× y máx.; colchón de 500 años por delante; si la reproducción alcanza a la simulación, espera; rebobinar mueve el reloj;
  - **línea de tiempo:**
    - bandas de eras y marcadores de eventos con significancia ≥ 0,8, solo hasta lo ya visto (D49); con 0,6 eran ~9.000 marcas;
    - lo simulado por delante va como franja neutra;
    - se navega con clic, arrastre y ←/→;
  - **mapa en vivo:** relleno político (un color por id de polity) y asentamientos reales por nivel;
  - **mundos guardados** en IndexedDB (bytes del `.wsim` + metadatos): guardar, lista, cargar (`?load=<id>` regenera el mundo y continúa desde el último año) y borrar;
  - **verificación:**
    - tests de historia y de la web;
    - E2E de Playwright (`apps/web/e2e`, Chromium y Firefox, 4/4): reproducción, polities y asentamientos en el mapa, rebobinar con la línea de tiempo, guardar → recargar → cargar → continuar con el mismo hash; en el CI corre en el job `determinism`;
    - en el navegador: el hash del estado en k = 1.500 y el final después de guardar en 1753, recargar y continuar son idénticos a los de Node (`ab57ea65…`, `3b5328aa…`);
    - captura en `docs/phases/P01/img/vivo-p15.jpg`;
  - **`ws health` mide la duración a 1×.** Con 10 seeds la mediana da **13,7 min** (rango 4,0–15,0) y solo 1 de 10 queda en 9–11 min. La causa es la dispersión bimodal de la simulación: 5 seeds llegan a la era moderna hacia el −6000 y tocan el piso de 15 min; una no tiene agricultura hasta el 798 y dura 4 min. La tabla de D48 no lo arregla. **Decisión pendiente** con Cristian; la línea base de salud se regeneró con el campo nuevo (mismos resultados, solo cambian los tiempos);
  - **Δ (para el REPORT):**
    - `PLAYBACK` vive en `packages/history` y no en la config de `apps/web` (D48), para que `ws health` use la misma función;
    - el color político sale del id de polity (el coloreo de grafo es P2.4);
    - la línea de tiempo funcional y neutra ya está en P1.5; su lugar y aspecto los fijan los wireframes de P1.6;
    - una historia cargada arranca en su último año;
    - `dominantEra` se separó de `summarize` (es barata) para medir el ritmo por año;
  - **riesgos:**
    - con un archivo cargado, el estado completo de un año viejo cuesta hasta 999 años de re-simulación (1,5–2,1 s, todavía sin barra de progreso; la necesita el inspector de P1.6);
    - el mapa y el Worker tienen cada uno su copia del mundo (memoria sin medir: P1.9);
    - con el panel oculto del navegador integrado, el mundo chico tardó 70–114 s en cargar (L-019): la verificación visual se hizo con Playwright headless;
  - LEARNINGS L-022 (nombres que difieren solo en mayúsculas) y L-023 (arneses de `postMessage` sin copia);
  - **próximo:** la decisión del ritmo, y P1.6 empezando por los wireframes 🎨 (mock-first).

- **2026-10-16 (sesión P1-2, P1.8 y P1.4 hechas):**
  - **`ws health`** (32ae77f): N seeds en paralelo con invariantes por tick, bandas y ventanas del Apéndice A escaladas por la tierra de cada mundo, reporte MD + HTML en `out/health/`, comparación contra la línea base (`docs/phases/P01/health-baseline.json`, generada con el contenido calibrado `15186f8…`; su etiqueta dice motor 0.1.2 porque la versión se subió después, sin cambios de comportamiento); job `health` en el CI por PR;
  - **calibración v1** (10 seeds del mediano, D55: `cropReach`, invención ∝ área × √densidad): 0 invariantes rotos, 0 hegemones; medianas: agricultura −10.194, primera ciudad −4.218, bronce −3.655, escritura −3.268; 235 M personas en el 1 d.C. (7/10 dentro de la banda); 44 polities activas; `ENGINE_VERSION` 0.1.3;
  - **pendiente de calibración (P4/P5):** la dispersión entre seeds es bimodal (unas despegan temprano: imprenta y pólvora antes de Cristo; otras no llegan) y la población se estanca después del 1500 (366 M en 1900; banda 0,9–2,2 mil M);
  - **historia v1** (`packages/history`): grabador fuera del pipeline (marcos visuales, deltas anuales, series cada 10 años con población en u16 logarítmico y fracción urbana en u8, agregados por año, eventos, keyframes completos cada 100 años en memoria); consultas `mapAt`, `seriesAt`, `provinceAt`, `polityAt`, `eventsBetween` y `fullStateAt` (keyframe + re-simulación, hash idéntico al real); codec `.wsim` v0 (META, VKEY, DELT, SERI en diferencias zigzag, AGGR, EVNT, KEYF cada 1.000 años, FINL) con `inspectWsim`; continuar desde FINL a mitad de corrida da el mismo hash;
  - **medición en el mediano** (`ws run --wsim`, detalle en ADR-008): `.wsim` de **5,69 MB** para 13.900 años (presupuesto 20); mapa a la fecha ≤ 0,1 ms; estado completo en vivo 167 ms en promedio y 278 ms como máximo (presupuesto 500); desde el archivo 1,5–2,1 s (con progreso, D01-c); grabar 0,4 ms/año;
  - **Δ (para el REPORT):** sin bloque INDX (el archivo se carga entero; índice de la enciclopedia en P11); eventos por año, no por siglo; guardar en IndexedDB y el E2E de "cargar a mitad de corrida" van con el Worker en P1.5; las latencias se miden en `ws run --wsim`, no en los tests (frágiles en paralelo); el titular de un título a la fecha sale de los eventos `ruler.succeeded` cuando lo pida el inspector (P1.6);
  - **riesgos:** EVNT pesa 1,7 MB con 51.508 eventos (~33 B por evento; el codec escribe tipo y datos como texto) y crece con cada fase; los keyframes en memoria suman 13,5 MB;
  - **P1.2 (mapa v1) mergeada** en la rama de fase con el OK de Cristian (rama `claude/eager-lamport-065b7b`, handoff abajo); conflictos solo en LEARNINGS y STATUS (se conservaron los dos lados); falta la medición de Cristian en un navegador visible (checkpoint 1, `docs/phases/P01/mapa.md` §8);
  - **próximo:** P1.5 Tiempo y director v1 (Worker de simulación por tandas, velocidades, ritmo por era, guardar en IndexedDB).

- **2026-10-16 (sesión paralela P1.2, mapa v1 hecho):**
  - **rama `claude/eager-lamport-065b7b`** (cortada de `phase/p01-rebanada` en 115306d), sin push; mergeada en la rama de fase el 2026-10-16 con el OK de Cristian;
  - **qué se hizo:**
    - Worker de worldgen + cliente tipado en `apps/web/src/worker`;
    - mapa en `apps/web/src/map`: WebGPU/TSL con fallback WebGL2, terreno por chunks con LOD y wrap, agua con lagos, ríos por caudal, relleno y fronteras por provincia, zoom semántico v0, marcadores instanciados, picking en CPU;
    - UI neutra con `?seed=` y `?size=` y claves i18n solo bajo `map.`;
    - 53 tests validados con 13 mutaciones;
  - **mediciones** en `docs/phases/P01/mapa.md` (mediano, dpr 2, headless):
    - primer cuadro: Chrome WebGPU 4,3–4,7 s, WebGL2 4,5–5,3 s, Firefox 137 WebGL2 7,3–7,6 s (el worldgen es el 85–90 %);
    - sin congelamientos después de la carga;
    - recorrido: Chrome 60 fps con la cola en 1; Firefox 59,3 fps (p5 57,1);
    - margen: WebGPU ×8, WebGL2 ×3;
  - LEARNINGS L-018 a L-021 (L-017 es de la sesión principal);
  - **falta:** las mediciones visibles de Cristian para el checkpoint 1 (instrucciones en `mapa.md` §8);
  - **ojo** (resuelto en el merge): los tests de `tools/determinism` y `tools/cli` que generan mundos ya tienen timeouts explícitos (L-017, promovida a CLAUDE.md).

- **2026-10-16 (sesión P1-2, P1.3 hecha):**
  - **idioma v1** (`packages/lang`, 03b4084): fonología por seed y nombres romanizados;
  - **guard de contratos por filas comunes** (`core`, 77f9ad7): un campo cambió solo si cambió en una fila que existía antes y después; habilita la propiedad por campo del modelo (p. ej. `Title.holder` de succession en filas que crea statecraft);
  - **simulación v1** (4d9722a): estado de P1, culturas placeholder con idiomas y 9 sistemas con contrato (production, demography, knowledge, characters, succession, statecraft, diplomacy, military, settlements) + ledger + derive; 17 tipos de evento con plantillas es/en; contenido de 14 innovaciones, 5 eras y niveles de asentamiento;
  - calibración v1 en el mediano (3 seeds): hierro hacia el 1 d.C., 128–350 M personas, urbanización 3,8–7,9 %, 49–75 polities en el 1 d.C.; 1,5–2,1 ms/año (presupuesto 10);
  - **determinismo con el motor real:** Chromium y Firefox idénticos a Node en 13.900 años; la corrida completa tarda ~2 min en Node y ~3 en cada navegador, así que en los PR el CI corre 3.000 años y la completa queda para `main` y el cron;
  - **Δ (para el REPORT y `model.md` v1.1):** `Province.cropShare` en lugar de `landUse` ×5; `Title.heir` (characters); batallas, tratados e invenciones solo como eventos (M2); guerra activa en `war` (diplomacy) + `front` (military) en lugar de `WarSide`; efectos de innovaciones como datos sobre el bitset (no como filas de `Modifier`); invención ∝ población (no ∝ provincia) y difusión ponderada por días; `chronicle` pasa a P1.4;
  - **riesgos anotados:** al 1900 el estado pesa 1,3 MB y su hash cuesta ~26 ms (nombres y personas): pesa en los keyframes (P1.4) y en el hash por año; la dispersión entre seeds es grande (la calibración fina es P1.8); el mundo chico corre más rápido que el mediano (los requisitos de asentamiento dependen de la resolución);
  - LEARNINGS L-017 (timeouts de tests pesados bajo `pnpm check`);
  - **próximo:** `ws health` (P1.8) para calibrar con 10 seeds, después historia (P1.4). El checkpoint 2 necesita además el mapa político (P1.2).

- **2026-10-16 (sesión P1-2, P1.1 hecha):**
  - **worldgen v1** en `packages/worldgen` (commit ed81874): placas sobre el cilindro + ruido (reescrito del spike A), nivel del mar por percentil, erosión térmica; clima con humedad advectada y sombra orográfica; 9 biomas en contenido; priority-flood con lagos y caudal; provincias Poisson + Dijkstra con fusión de diminutas; zonas marítimas; grafo con estrechos; `WorldStatic` v1 con hash y validación;
  - mediano en **3,64 s** en Node (`ws bench`, métrica `worldgen.medium`; presupuesto 20 s); 1.501 provincias, tierra 0,299 para 0,30;
  - calibración v1: hundimiento polar (el cilindro sobrerrepresenta los polos), lagos solo con más de 150 m de relleno (sin erosión hidráulica sobraban); el clima fino es P3;
  - suite de determinismo sobre el mundo chico real, generado en el Worker de la página (Chromium y Firefox idénticos a Node); `ENGINE_VERSION` 0.1.1;
  - `ws run` genera mundos reales (`--size`, `--map`, `--land`; `--grid` para la grilla de prueba);
  - LEARNINGS L-016 (`Stream.sub` reemplaza, no anida);
  - **Δ:** el host del Worker de worldgen en `apps/web` va con P1.2 (lo consume el mapa); en P1.1 el worldgen corre en un Worker en la página de determinismo;
  - **próximo:** P1.3 acá; P1.2 en una sesión paralela que toca solo `apps/web` (propuesta como tarjeta).

- **2026-10-16 (sesión P1-2, P1.0 bases):**
  - BRIEF aprobado tal cual (D48–D54) y registrado; rama `phase/p01-rebanada`;
  - **P1.0 hecha** (commits en la rama):
    - `core/scheduler`: `SoaBuffer` (columnas tipadas, `reserve`/`append`/`clear`; `append` nunca reasigna, L-007); bench 30.000 deltas: SoA 0,40 ms vs objetos 0,55 ms;
    - `@ws/content`: tablas con zod, índice = enum del estado, hash de contenido (golden `5f7ebcad944a9320`); tablas `worldSize`, `mapType`, `stratum`, `law`; nombres es/en exigidos por test;
    - `@ws/worldgen`: contrato `WorldStatic` v0 (provincias SoA, grafo CSR en días/km, hash, validación) + mundo de grilla para tests;
    - `@ws/sim`: estado (world, province, pop, polity), `Sim.create/load/step`, snapshot versionado por motor + contenido + hash del mundo; `ledger` (M1) con contabilidad por causa, escalado de excesos, fusión de pops < 1 persona y territorio por prioridad; `derive` con CSR; invariantes I2–I6 e I10 por tick; tests con carga de prueba de 300 años con guard, guardar/cargar idéntico, propiedades y mutaciones;
    - `ws run` (hashes por año y resumen); `ENGINE_VERSION` 0.1.0;
    - `tools/determinism` reemplaza al spike C en el job `determinism` (contenido, mundo, math, RNG y hash por año de la sim real; Chromium y Firefox idénticos a Node localmente; página para Safari en `/tools/determinism/`);
  - **Δ respecto del BRIEF (técnicos, informar en el REPORT):** las tablas de contenido y los campos de cada entidad se crean con el sistema que los usa (P1.1/P1.3), no todos en P1.0; el escenario de la suite de determinismo es la grilla hasta P1.1, y con solo ledger + derive el hash por año todavía cubre poco (crece con cada sistema);
  - LEARNINGS L-015 (`not.toThrow(Clase)` pasa con otro error);
  - verificado en un clon limpio: `pnpm install --frozen-lockfile` + build + tests;
  - **próximo:** P1.1 Worldgen v1 en el Worker de worldgen; al fijar `WorldStatic`, proponer la sesión paralela de P1.2 (mapa).

- **2026-10-16 (sesión P1-1, apertura de P1):**
  - leídos los docs de arranque del prompt de P1, `packages/core`, los tres spikes y el CI; confirmado en STATUS y `decisions.md` que P0 está ✅ cerrada (OK registrado, PR #1 mergeado);
  - **`docs/phases/P01/BRIEF.md` escrito y presentado** (📋 en revisión):
    - tareas P1.0–P1.10 refinadas con el estado real; Δ: suite de determinismo en `tools/determinism`, guardar = bytes del `.wsim`, tarea de cierre P1.10;
    - 🔶 D01-a ritmo por era (era dominante + piso de duración); D01-b simulación adelantada con colchón (nueva); D01-c resúmenes mínimos + registros permanentes; D01-d ítems límite del alcance; D01-e borrar `spikes/` al cerrar P1;
  - **inconsistencia a resolver con Cristian:** el prompt pide reclamos en el ledger de P1, pero en P1 no hay productores y `Claim` es de P7 → propuesta: diferirlos a P7 (D01-d, pregunta 2);
  - sin código ni commits: el BRIEF y este STATUS quedan sin commitear hasta la aprobación (van a la rama `phase/p01-rebanada`);
  - **próximo:** respuesta de Cristian → registrar la aprobación (D# nuevas) → rama de fase → P1.0.

- **2026-10-16 (cierre de P0):**
  - OK de cierre de Cristian registrado en `decisions.md`; REPORT y BRIEF marcados como cerrados;
  - PR #1 mergeado a `main` con merge commit; desde `main` corren el deploy de producción y el job nocturno de determinismo;
  - **próximo:** abrir P1 en una sesión nueva con `docs/prompts/P01-rebanada-vertical.md`.

- **2026-10-16 (sesión P0-9):**
  - Safari sin modo de bajo consumo: 60,0 fps → spike A cumple en los tres navegadores;
  - D46: prueba del README en clon nuevo diferida a P13; D47: promoción de spikes aprobada (§9 del REPORT);
  - REPORT de P0 final y prompt de P1 refrescado; solo falta el OK de cierre y el merge.

- **2026-10-16 (sesión P0-8):**
  - mediciones de Cristian registradas: Chrome visible 118,8 fps (120 Hz) ✅; Safari 29,9 fps con la GPU al 30% (tope de 30 Hz del sistema, probable modo de bajo consumo) → repetir; Firefox p5 107 con un congelamiento de 8 s → repetir y anotar backend;
  - **spike C completo:** Safari 26 real idéntico a Node en los 14.000 años;
  - CI completo en verde (check + determinism 14.000 años + deploy).

- **2026-10-16 (sesión P0-7):**
  - checkpoint 3: Cristian aprobó ADR-006 (D43), opción B de keyframes del ADR-008 (D44) y las métricas de §2 + 2 nuevas (D45); plan a v1.1;
  - CI: el job `determinism` corre 14.000 años en Chromium, Firefox y WebKit (Linux) en ~4 min, todo idéntico a Node; el bench del CI compara contra una base del propio runner (`bench-baseline-ci.json`);
  - `REPORT.md` de P0 en borrador (faltan las mediciones manuales y la decisión de promoción de spikes).

- **2026-10-16 (sesión P0-6):**
  - spike A integrado (merge de la sesión paralela; LEARNINGS renumeradas);
  - **spike B** (`spikes/worker`): 14.000 años en 45 s (Chromium) y 60 s (Firefox) en un Worker, UI a 60 fps; rebobinado del mapa 0,03 ms, estado completo a una fecha 250–460 ms; keyframes cada 100 años = 13 MB con un estado mínimo → ADR-008 propone keyframes cada 1.000 años en el archivo;
  - **spike C** (`spikes/determinism`): idéntico a Node en Chromium y Firefox (14.000 años, 18 funciones de math, RNG) y en WebKit sobre Linux en el CI; job `determinism` por PR; Safari pendiente;
  - **P0.17** `ws bench` con línea base del M1 Pro y chequeo de regresión normalizado en el CI;
  - ADR-005…008 escritos (006 y 008 propuestos, esperan el checkpoint 3);
  - `CLAUDE.md` con comandos reales; LEARNINGS L-012 (WebKit de Playwright en macOS 26.0), L-013 (promovida a CLAUDE.md), L-014.

- **2026-10-15 (sesión P0-5):**
  - `model.md` v1.0 **aprobado** con M1–M8 (D42);
  - **bloque 4 hecho** en `packages/core` (244 tests):
    - P0.8 `events`: registro con clave i18n, umbral y significancia; bus con ids desde el estado, validación de causas, contrato del emisor; codec y `hashEvents`;
    - P0.9 `modifiers`: stats con forma de agregación, dueño por fila, vencimiento, `explain()`, resultado independiente del orden de alta;
    - P0.10 `time` (calendario sin año 0) + `scheduler` (14 fases, cadencias, escritor único estático, buffers, guard por huella de campo);
    - `@ws/i18n`: `formatYear` / `formatNumber` (es/en);
  - tests débiles detectados con mutación y corregidos (L-004 ampliada); L-011 (resúmenes con grep);
  - la sesión del spike A sigue trabajando en `p00-spike-terrain`.

- **2026-10-15 (sesión P0-4):**
  - primer deploy a Cloudflare OK (preview comentado en el PR #1 por el CI); el certificado TLS del subdominio de rama todavía estaba en emisión;
  - `docs/model.md` 1.0-rc escrito (≈980 líneas): entidades, dueños, pipeline, buffers, 25 contratos, invariantes, eventos, decisiones M1–M8;
  - nuevos respecto del plan: sistemas `ledger` (M1) y `factions` (M5), `Person`/`CharacterDetail` (M6), costo en `days` (M7);
  - `UNITS` alineado con el glosario + test doc↔código;
  - spike A delegado a la sesión `spike-terrain` (worktree, rama `p00-spike-terrain`, sin PR propio).

- **2026-10-15 (sesión P0-3):**
  - **bloque 2 hecho** en `packages/core` (205 tests):
    - hash: XXH32 propio (vectores de referencia) y `hash64` = 2×XXH32;
    - P0.4 RNG por contador (`rng.stream().sub().at(entidad, año)`), registro único de streams, tests estadísticos;
    - P0.5 `core/math`: port de fdlibm, ≤ 2,2 ulp vs V8, 107 vectores golden bit a bit;
    - P0.6 almacenes: `Table` SoA, `SparseTable`, `Globals`, ids nunca reutilizados, unidades obligatorias;
    - P0.7 snapshot `WSST` + `hashState` sobre los bytes serializados; 15.000 pops: serializar 0,8 ms, hash < 1 ms;
  - ADR-001 a ADR-004 escritos con mediciones; decisiones D38–D41;
  - bugs encontrados y corregidos: crecimiento del buffer del serializador (L-007), reemplazo por script que no se aplicó (L-008);
  - XXH64 descartado con datos (50 MB/s vs 3,3 GB/s);
  - **pendiente:** confirmar el primer preview de Cloudflare en el PR #1 (los secretos ya están) y la prueba del README.

- **2026-10-15 (sesión P0-2):**
  - BRIEF aprobado tal cual (D30–D37) y registrado;
  - repo público creado; `main` tiene solo los docs; todo lo demás va por la rama de fase y el PR #1 (draft);
  - **bloque 1 hecho:** P0.1 (README, commitlint con tarea obligatoria, husky, plantilla de PR), P0.2 (monorepo, paquetes, `apps/web` con toggle es/en, `ws --version`), P0.3 (lint de determinismo con allowlist de `Math`, texto de UI, fronteras con dependency-cruiser; 119 tests del lint, validados con mutación), P0.16 (workflow `CI`: check + deploy a Cloudflare Pages por direct upload);
  - TypeScript fijado en 6.0.3 (typescript-eslint no soporta TS 7; L-005);
  - LEARNINGS L-004 (test autorreferencial), L-005, L-006 (loop de i18n en la placeholder, detectado en el navegador);
  - **falta para cerrar el checkpoint 1:** CI verde en GitHub, secretos de Cloudflare, primer preview, protección de `main` (PR + check `check` obligatorios, sin aprobación obligatoria), prueba del README por Cristian.

- **2026-10-14 (sesión P0-1):**
  - leídos todos los docs de arranque; plan v1.0 confirmado;
  - Q1–Q4 resueltas (D26–D29): Cloudflare Pages, repo público, cuenta `crissanchez8`, MIT;
  - límites gratuitos verificados en docs oficiales (Cloudflare Pages, GitHub Pages, Actions) y soporte WebGPU en macOS (Firefox ≥ 147);
  - `docs/phases/P00/BRIEF.md` escrito y presentado. Sin código todavía.

- **2026-10-14:**
  - entrevista inicial y análisis del proyecto anterior;
  - `DEVELOPMENT_PLAN.md` v0.2 con subtareas por fase;
  - contrato de trabajo (§15) y `CLAUDE.md`;
  - `decisions.md` (D1–D25), `LEARNINGS.md` con herencia del proyecto anterior;
  - plantillas BRIEF/REPORT/ADR;
  - prompts P0–P13.

  Plan aprobado como v1.0. No hay código todavía.

## Decisiones pendientes
- Ninguna. BRIEF de P3 aprobado tal cual (D75–D82).
