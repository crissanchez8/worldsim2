# BRIEF — P03 · El planeta físico

| | |
|---|---|
| **Fecha** | 2026-12-30 |
| **Estado** | ✅ Aprobado el 2026-12-30, tal cual (D75–D82) |
| **Tamaño** | L |
| **Fase anterior** | P2 cerrada el 2026-12-29 ([REPORT](../P02/REPORT.md)); PR #3 mergeado a `main` (ebd43e8) |

> No se escribe código de esta fase hasta que Cristian apruebe este BRIEF.

## 1. Objetivo
El planeta sale de procesos físicos (placas, erosión, vientos, ríos, suelos) y se nota al mirarlo:
cordilleras anchas donde chocan placas, ríos que serpentean, desiertos donde corresponde y
provincias que siguen crestas y ríos. Hoy el mapa es placas simples más ruido.

## 2. Contexto

### Punto de partida medido (2026-12-30, motor 0.1.3, 18 mundos medianos)
| Qué | Hoy | Lectura |
|---|---|---|
| Generar el mediano (Node, M1 Pro) | 3,7–4,3 s | Relieve 1,4 s, placas 0,6, provincias 0,5, mares 0,4–0,5 |
| Tierra por encima de 2.000 m | **entre 2 % y 60 %** según la semilla | La altura se escala con el pico más alto de cada mundo: un solo pico cambia todo el planeta |
| Tierra alta junto a un borde convergente | ≥ 70 % en 10 de 18 mundos | El criterio de salida hoy no se cumple |
| Ríos grandes en tramos rectos de 10 celdas o más | 18–35 % del largo; el peor, 169 celdas (≈ 3.300 km) | Es la diagonal que se ve en el mapa |
| Desierto entre 15° y 35° | 73–97 % | Razonable, pero por bandas de latitud fijas |
| Tierra que comparte el bioma más común de su fila | 62–82 % | Mide las franjas horizontales: tiene que bajar |
| Lagos | 0 a 48 por mundo | Muy irregular |
| Tierra que emerge con el mar más bajo (6 semillas) | A −80 m, +1,1 a +4,6 %; a −120 m, +1,6 a +7,1 % | Poca superficie para la deglaciación: falta modelar la plataforma |
| Memoria del ráster | 48 MB, con una copia en el mapa y otra en el Worker | La simulación no usa el ráster: esa copia sobra |

### Qué enseñó el prototipo de erosión (descartable, fuera del repo)
- **Entra en tiempo en TypeScript:** 190 ms por iteración a 2048 × 1024 y 47 ms a 1024 × 512, sin
  optimizar.
- **No alcanza sola:** con 20 iteraciones, los tramos rectos bajan de 34 % a 21 %. Las cordilleras
  siguen siendo tubos finos sobre el borde de la placa y la costa sigue siendo ese borde.
- **Los ríos rectos nacen en las depresiones grandes y planas**, por cómo se rellenan.

**Consecuencia:** la tectónica v2 va primero, y los continentes dejan de tener la forma de su placa.

### LEARNINGS que aplican
H-13 (franjas, cordilleras de una línea, gusanos) · L-004 (validar cada test con una mutación) · L-016
(`sub` no anida) · L-017 (timeouts) · L-020 (no comparar mundos con `toEqual`) · L-028 (colores como se
ven) · L-032 y L-035 (mirar las capturas, 200 %, sin mouse) · L-034 (medir antes y después seguidos).

### Decisiones vigentes que condicionan
D6 (cilindro) · D21 (≈ 1.500 provincias) · D24 (costo cero) · D56 (la calibración histórica es de P4/P5)
· D59, D63 y D72 (un tema, paleta política) · D68 (Atlas suizo) · D70 (herramientas de diseño).

## 3. Alcance
### Entra
- Worldgen v2 completo, provincias v2, deglaciación, presets y parámetros nuevos.
- Génesis en "Crear", modos de mapa, rótulos y fronteras suaves, con las piezas del Design System.
- Suelo, fertilidad, recursos y especies de cada provincia **a la vista en el inspector**: si no se
  ven, no se pueden revisar.
- Suite de salud geográfica (`ws geo`).

### No entra
- Que recursos y especies tengan efecto en la simulación: P4 (domesticación) y P6 (bienes).
- Migración general y repoblamiento de la tierra que deja el hielo: P4.
- Cambio climático histórico, erupciones y sismos: P10. P3 solo deja los mapas de riesgo.
- Calibrar la historia contra el Apéndice A (D56). P3 no la empeora ni la persigue.
- Nubes, agua animada, vegetación 3D y todo pulido visual: P12.

## 4. Tareas
En orden de trabajo. Lo marcado **Δ** cambia o agrega algo respecto del plan.

**P3.0 Medir antes (Δ)**
- [x] `ws geo`: métricas de §8 sobre N semillas en paralelo, con reporte y mapas PNG
- [x] Línea base de P2 guardada (commit ebd43e8) y tiempos por etapa en el bench

**P3.1 Tectónica v2**
- [x] **Δ** Corteza continental separada de la placa: un continente puede ocupar parte de una placa y
  tener costas lejos de sus bordes
- [x] Bordes por tipo, con ancho y altura según convergencia y edad; fosas, arcos, rifts, dorsales
- [x] Puntos calientes con cadenas de islas; plataforma continental explícita
- [x] **Δ** Altura en metros con distribución estable entre semillas (corrige el 2–60 %)
- [x] Mapas de vulcanismo y sismicidad

**P3.2 Erosión** (🔶 D03-b)
- [x] Hidráulica en dos resoluciones + térmica, con intensidad según la edad del mundo
- [x] Sedimentación: llanuras aluviales y deltas
- [x] Las depresiones se abren por su salida más baja en vez de rellenarse planas
- [ ] ADR con la medición final en Chrome y Firefox (ADR-009 escrito; falta Firefox)

**P3.5 Hidrología v2**
- [x] Strahler; lagos con salida y salinos según balance de agua; deltas; navegabilidad; inundación
- [x] Trazado sin rectas largas en llanura

**P3.3 Clima v2** (🔶 D03-d)
- [x] Temperatura con continentalidad y corrientes; vientos en dos dimensiones, no por fila
- [x] Humedad con sombra orográfica; ZCIT que se mueve con la estación; amplitud y lluvia estacional
- [x] Parámetros de temperatura y lluvia global (en el motor; se conectan a "Crear" en P3.11)

**P3.4 Biomas v2** (🔶 D03-c)
- [x] 14 clases con estacionalidad, transiciones irregulares y campo de vegetación
- [x] Colores en el Design System **antes** de pintarlos, con los tests de daltonismo

**P3.6 Suelos · P3.7 Recursos · P3.8 Especies**
- [x] Suelos por material, clima y edad; fertilidad y laboreo
- [x] Yacimientos por origen geológico, con cantidad (toneladas) y accesibilidad
- [x] Unas 20 especies con envolvente climática y continente de origen; algún continente pobre en
  grandes mamíferos

**P3.10 Provincias v2**
- [x] Densidad por habitabilidad; fronteras por crestas y ríos; topes de tamaño (D91)
- [x] Mares costeros y oceánicos, estrechos, estadísticas estáticas (D92; las corrientes por zona, con
  la navegación)
- [x] Nombres provisorios (🔶 D03-f), con los textos `live.entity.province` y su fallback (D93)
- [x] **Δ** El Worker de simulación recibe el mundo sin ráster (80 MB → 0,3 MB)
- [x] `ws health --seeds 30`: 0 choques de color (80 historias, al cerrar)

**P3.9 Deglaciación** (🔶 D03-a). Va después de P3.10, porque define qué provincias se inundan
- [x] Sistema `environment` v1: nivel del mar, provincias sumergidas, evento "el mar cubre…" (D94, D95)
- [x] La gente se muda a provincias vecinas; qué pasa con asentamientos y capitales, con test (D96)

**P3.11 Parámetros y presets**
- [x] 6 tipos de mapa definidos en placas; edad, temperatura y lluvia en "Crear" y en el link
  (D97, D99)
- [x] Un mundo degenerado se rechaza con un mensaje claro (D98)
- [x] Mundos guardados con el motor anterior: hoy la app promete que se pueden mirar, pero el mapa
  regenerado ya no coincide y el archivo se rechaza con un error técnico (ver pregunta 3; D100)

**P3.12 Génesis animada 🎨** (🔶 D03-g) · maqueta primero
- [x] "Crear" con seis planetas listos, su imagen y "Ajustar a mano" (D101)
- [x] Génesis de ocho actos con los datos reales del motor, sin demorar la generación ni cambiar el
  mundo; con menos movimiento, cuadros fijos

**P3.13 Render v2**
- [x] Modos: político, terreno, biomas, relieve y, **Δ**, fertilidad (D102)
- [x] Fronteras y costas suaves de lejos, calculadas en el shader sin texturas más grandes
- [x] Rótulos de mares, cordilleras, ríos, estados, capitales y ciudades (🔶 D03-e), con `MAP_LABEL`
  (D104)

**P3.14 Salud geográfica y cierre**
- [x] 30 semillas, checklist visual, líneas base nuevas, `model.md` v1.2, REPORT y prompt de P4
- [x] Revisar el ajuste de alturas: en 12 de 15 mundos está al tope y no llega a la tierra alta pedida
  (D99; queda como está, D106)
- [x] Recalibrar la población (D83, D90): tierra cultivable contra la Tierra (D105)
- [ ] Safari: repetir la medición de recarga que en P1 dio 19 s (la hace Cristian)

### Checkpoints con Cristian
| Checkpoint | Qué se muestra | Cuándo |
|---|---|---|
| 1 · Relieve | Mapas de 6 semillas, antes y después: placas, cordilleras, ríos | Tras P3.1, P3.2 y P3.5 |
| 2 · Clima y biomas | Los mismos 6, con lluvia y biomas, y la comparación con la Tierra | Tras P3.4 |
| 🎨 3 · Maquetas | "Crear" con presets y génesis; mapa con rótulos y modos | Antes de cablear P3.12 y P3.13 |
| 4 · Cierre | La app completa y capturas de 6 semillas variadas | Tras P3.14 |

## 5. Decisiones 🔶

### 🔶 D03-a · Deglaciación (Q7)
| Opción | Pros | Contras |
|---|---|---|
| **A. Provincias que se inundan en años fijos (recomendada)** | Puentes de tierra que se cierran y pueblos que quedan aislados; es historia real | Toca simulación, historia y mapa; hay que cubrir casos raros, como una capital inundada |
| B. Costas estáticas | Nada que mantener | Se pierde el aislamiento de continentes, que P4 usa para culturas e idiomas |
| C. Solo visual: el mar sube en el dibujo | Barata | El mapa muestra algo que la simulación ignora |

**Recomendación: A**, con tres precisiones:
- cada provincia es **entera** permanente o inundable, nunca a medias;
- la costa se dibuja celda por celda según el año, y la provincia se inunda en un año fijo;
- el hielo que se retira se calcula y se dibuja, pero **no afecta a la población hasta P4**: sin
  migración, esas tierras quedarían vacías para siempre.

**Cambia un dato del plan (Δ):** los −120 m no corresponden al 12.000 a.C.
- El mínimo, unos −134 m, fue hacia el 19.000 a.C. ([Lambeck 2014][lambeck]).
- Hacia el 10.000 a.C. el mar ya estaba entre −55 y −62 m ([Bard 2010][bard]).
- La corrida arrancaría entonces cerca de **−80 m**. Es mi estimación: el dato de 10.000 a.C. más la
  suba media de 12 m por milenio de Lambeck. No encontré el valor publicado para esa fecha.

Se inunda menos tierra que con −120 m, y por eso la plataforma continental de P3.1 importa.
**No recomiendo C:** rompe la regla de que lo que se ve es lo que pasa. **Bloquea:** P3.9, P3.10.

### 🔶 D03-b · Tecnología de la erosión
| Opción | Pros | Contras |
|---|---|---|
| **A. TypeScript en dos resoluciones (recomendada)** | Sin herramientas nuevas; determinista; ≈ 5 s estimados (40 iteraciones a media resolución y 15 a completa) | Firefox tarda 1,7 veces más: el total puede quedar cerca de 20 s |
| B. WASM (Rust) | Más rápido y también determinista | Suma Rust al repo, al CI y a cada cambio |
| C. WebGPU | La más rápida | El resultado puede variar según la placa de video |

**Recomendación: A**, con tope propio de 12 s en Node para todo el worldgen. Si se pasa después de
optimizar, te traigo B con números.
**No recomiendo C:** el mismo link podría dar mundos distintos en dos computadoras. **Bloquea:** P3.2.

### 🔶 D03-c · Set de biomas
| Opción | Pros | Contras |
|---|---|---|
| A. Las 14 del plan | Ya escritas | El manglar mide menos que una celda (20 km) y falta el desierto frío |
| **B. Las 14, con desierto frío en lugar de manglar (recomendada)** | Cubre Gobi y Patagonia, claves para pueblos pastores | El manglar queda dentro de humedal |
| C. Unas 18 | Más detalle | Casi imposible distinguirlas con daltonismo |

**B queda así:** hielo, alpino, tundra, taiga, bosque templado, pradera, estepa, mediterráneo, desierto
frío, desierto cálido, sabana, bosque monzónico, selva tropical y humedal.
**No recomiendo C:** 14 colores ya es exigente. **Bloquea:** P3.4 y sus tokens.

### 🔶 D03-d · Cómo se valida el clima
| Opción | Pros | Contras |
|---|---|---|
| **A. Correr nuestro clima sobre el relieve real de la Tierra y comparar con la lluvia medida (recomendada)** | Prueba objetiva: si reproduce el Sahara y el Amazonas, el modelo sirve | Hay que descargar dos archivos públicos y guardar una versión reducida en el repo |
| B. Comparar a ojo con mapas | Sin descargas | Es opinión, y no detecta retrocesos |

**Recomendación: A.** Aprobarla autoriza a bajar estos dos archivos, y nada más:

| Dato | Fuente | Tamaño | Condiciones |
|---|---|---|---|
| Lluvia media mensual (GPCP) | [NOAA PSL][gpcp], `precip.mon.ltm.nc` | ≈ 0,7 MB | Pide citar la fuente; la página no declara licencia |
| Relieve de la Tierra (ETOPO 2022), un punto por grado | [NOAA ERDDAP][etopo] | < 1 MB (estimado) | Uso y redistribución libres |

Como la lluvia no declara licencia, al repo público va el **resultado** (promedios por latitud y
región, con cita) y no el archivo.
**No recomiendo B sola:** "de manual" y creíble se parecen a simple vista. **Bloquea:** el test de P3.3.

### 🔶 D03-e · Rótulos del mapa
| Opción | Pros | Contras |
|---|---|---|
| A. `troika-three-text` (plan §8.5) | Hecha para three.js | Con WebGPU dibuja un cuadrado blanco, y [el hilo del foro][troika] no trae solución |
| **B. Capa 2D propia sobre el mapa (recomendada)** | Usa las fuentes ya cargadas, texto nítido, curvas y halo; sin dependencia | El relieve no tapa los rótulos |
| C. Elementos HTML | Simple | Pesado con cientos de rótulos y sin curvas |

**Recomendación: B.** Que el relieve no los tape es lo normal en un atlas.
**No recomiendo A:** nuestro mapa usa WebGPU por defecto (D43). No la probé en el proyecto.
**Bloquea:** P3.13.

### 🔶 D03-f · Nombres provisorios
| Opción | Pros | Contras |
|---|---|---|
| **A. Nombres propios inventados por región (recomendada)** | "Combaten en Tamure" se recuerda; iguales en es y en | P4 los reemplaza por nombres de cada idioma |
| B. Descriptivos ("Costa norte del mar Aru") | Dicen dónde queda | Largos: no entran en la lista de eventos y hay que traducirlos |

**Recomendación: A.** Mares, cordilleras y ríos también reciben nombre, con el tipo traducido ("mar
Aru", "Aru Sea"). **No recomiendo B:** en la lista entran unos 40 caracteres. **Bloquea:** P3.10.

### 🔶 D03-g · Génesis
| Opción | Pros | Contras |
|---|---|---|
| **A. Mapa plano animado en "Crear" (recomendada)** | Muestra las etapas reales mientras se calculan; "Crear" sigue liviana (299 de 340 kB) | Menos espectacular que en 3D |
| B. En el mapa 3D | Más impacto | Obliga a bajar el motor 3D al entrar y duplica trabajo de P12 |

**Recomendación: A**, sin demoras artificiales y con cuadros fijos si se pidió menos movimiento.
**No recomiendo B** antes de P12 (D23). **Bloquea:** P3.12.

## 6. Impacto en el modelo de dominio
- **Parámetros:** `worldAge`, `temperature`, `rainfall` (ya previstos en `model.md` §4.1).
- **Ráster y provincias:** los campos marcados P3 en §4.2 y §4.3; los que admiten 8 bits van en 8 bits.
- **Tablas nuevas:** suelos, recursos, especies y, **Δ**, rasgos geográficos con nombre.
- **Estado:** `World.seaLevel` y `Province.submerged`, del sistema nuevo `environment`.
- **Evento nuevo:** `sea.flooded`, con plantilla es/en.
- **Versión y pruebas:** cambian el motor, el contenido, el golden y las líneas base de salud y bench.
  Todos los mundos cambian: la semilla 1 ya no será la misma.

## 7. Riesgos
| Riesgo | Mitigación |
|---|---|
| El worldgen se pasa de tiempo en Firefox | Bench por etapa desde P3.0 y tope de 12 s en Node |
| La tectónica no convence | Checkpoint 1 antes de construir clima y biomas encima |
| Memoria: el ráster crece | Campos de 8 bits y una sola copia |
| 14 biomas no se distinguen con daltonismo | Se resuelve en tokens antes de P3.4; leyenda e inspector dan el nombre |
| Otro grafo rompe la paleta política o la simulación | `ws health` de 30 semillas al cerrar P3.10, no al final |
| Capital o ciudad inundada | Casos escritos como tests; invariante: nadie vive en una provincia sumergida |
| El CI se alarga (determinismo ya tarda 15 min) | Medirlo en P3.2; las 30 semillas van al nocturno |

## 8. Criterios de salida (QA gate)
- [x] `ws geo` en verde en ≥ 27 de 30 semillas (28):
  - [x] ≥ 70 % del desierto cálido entre 15° y 35° (≥ 55 % en pangeas, D87), con máximo en 20–35°
  - [x] Banda ecuatorial más húmeda que la subtropical
  - [x] Ningún tramo de río sube; todo río termina en mar o lago
  - [x] ≥ 70 % de las cordilleras en bordes convergentes
  - [x] Fracción de tierra a ± 5 % del parámetro
  - [x] **Δ** Tierra por encima de 2.000 m entre 5 % y 20 %
  - [x] **Δ** ≤ 10 % del largo de los ríos grandes en tramos rectos de 10 celdas o más
  - [x] **Δ** Bioma más común por fila: ≤ 60 % de la tierra (D87; antes 55)
  - [x] Tamaño de provincias y conectividad dentro de rango
- [ ] Mundo mediano en ≤ 20 s en Chrome y, **Δ**, en Firefox (el de Playwright no arranca en esta Mac,
  L-012: lo mide Cristian)
- [x] 0 choques de color y 0 invariantes rotos en 30 semillas; ningún mundo sin estados en el año 1 d.C.
  (se cumple en las 30; en 50 extra de otros mapas falla 1, ver REPORT)
- [ ] Revisión visual de Cristian aprobada (6 semillas)
- [x] E2E, axe, zoom al 200 % y galería en verde; "Crear" ≤ 340 kB
- [ ] Determinismo idéntico en los tres motores; golden actualizado y justificado
- [ ] CI verde · bench dentro del presupuesto · REPORT, docs y prompt de P4 al día

Los tres umbrales Δ son propuestas mías a partir de lo medido; se confirman en el checkpoint 1.

## 9. Preguntas para Cristian
1. ¿Aprobás las siete decisiones como están recomendadas, o cambiás alguna?
2. ¿Te sirve que recursos, suelos y especies se vean ya en el inspector, aunque recién tengan efecto en
   P4 y P6?
3. Los mundos que guardaste con el motor actual no se van a poder abrir después de P3, porque su mapa
   se regenera distinto. Propongo un mensaje claro, con exportar y borrar. ¿Alcanza?

[lambeck]: https://sealevel.nasa.gov/publications/204/sea-level-and-global-ice-volumes-from-the-last-glacial-maximum-to-the-holocene
[bard]: https://www.college-de-france.fr/media/edouard-bard/UPL6798839879760186634_Bard10Science_SI.pdf
[gpcp]: https://psl.noaa.gov/data/gridded/data.gpcp.html
[etopo]: https://oceanwatch.pifsc.noaa.gov/erddap/info/ETOPO_2022_v1_60s/index.html
[troika]: https://discourse.threejs.org/t/troika-three-text-and-webgpu/55737
