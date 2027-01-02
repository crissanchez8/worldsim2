# REPORT — P03 · El planeta físico

| | |
|---|---|
| **Fecha de cierre** | — |
| **Estado** | 🧪 Esperando OK de Cristian (checkpoint 4) |
| **BRIEF** | `docs/phases/P03/BRIEF.md` (aprobado el 2026-12-30, D75–D82) |
| **PR / rama** | `phase/p03-planeta`, local: todavía no se subió |
| **Preview** | Sale con el PR |

## 1. Resumen
El planeta ahora sale de procesos físicos y se nota al mirarlo:
- **relieve** por choque de placas y erosión: cordilleras anchas y ríos que serpentean;
- **clima** con vientos, sombra de lluvia y estaciones, comparado con la lluvia medida de la Tierra;
- **14 biomas, suelos, yacimientos y 23 especies silvestres**, a la vista en el inspector;
- **provincias** que siguen ríos y crestas, con nombre propio, y un **mar que sube** y separa tierras;
- **seis tipos de mapa**, con edad, temperatura y lluvia a elección;
- **"Crear"** con seis planetas listos y la génesis animada con los datos reales del motor;
- **mapa 3D** con cinco modos, costas y fronteras sin escalones, y nombres.

Todos los mundos cambiaron: la semilla 1 ya no es la misma. Motor 0.9.0.

## 2. Tareas
| Tarea | Estado | Notas |
|---|---|---|
| P3.0 Medir antes | ✅ hecha | `ws geo` y línea base del motor 0.1.3 (`docs/phases/P02/geo-baseline.json`) |
| P3.1 Tectónica · P3.2 Erosión · P3.5 Ríos y lagos | ✅ hecha | ADR-009. Falta la medición en Firefox |
| P3.3 Clima · P3.4 Biomas | ✅ hecha | `ws earth` compara con la Tierra |
| P3.6 Suelos · P3.7 Recursos · P3.8 Especies | ✅ hecha | Se ven; su efecto llega en P4 y P6 |
| P3.9 Deglaciación | ✅ hecha | El hielo se dibuja y no afecta a nadie todavía (D75) |
| P3.10 Provincias y mares | ✅ hecha | La fuerza de las corrientes queda para la navegación (D92) |
| P3.11 Parámetros y tipos de mapa | ✅ hecha | |
| P3.12 "Crear" y génesis 🎨 | ✅ hecha | Checkpoint 3 aprobado |
| P3.13 Mapa: modos, costas y nombres | ✅ hecha | Checkpoint 3 aprobado |
| P3.14 Salud geográfica y cierre | 🧪 | Falta tu revisión y las mediciones en Firefox y Safari |

## 3. Desvíos respecto del BRIEF
- **Límites de `ws geo`:** bioma más común por fila de 55 a 60 %, y desierto en la franja ≥ 55 % solo en
  pangeas. Los aprobó Cristian en el checkpoint 2 (D87).
- **El nivel del mar no es estado:** sale del año (D94). El BRIEF preveía `World.seaLevel`.
- **Islas chicas:** dejan de ser provincias sueltas y se suman a una costa o a un archipiélago (D91).
- **Modos del mapa:** salieron "Un color por provincia" y "Sin relleno" (D102).
- **Ajuste de alturas:** se revisó y queda como estaba (D106).
- **Población:** se recalibró corrigiendo la tierra cultivable, no el rinde (D105).

## 4. Decisiones tomadas en la fase
| # | Decisión |
|---|---|
| D75–D82 | BRIEF: deglaciación, erosión en TypeScript, 14 biomas, clima contra la Tierra, rótulos propios, nombres provisorios, génesis plana, datos a la vista |
| D83–D90 | Agricultura provisoria, umbrales del relieve, aridez de Köppen, `ws earth`, límites corregidos, recursos, animales por continente, población pendiente |
| D91–D96 | Provincias, zonas marítimas, nombres, nivel del mar, plataforma, qué pasa con la gente |
| D97–D100 | Tipos de mapa, rechazo de planetas, edad y clima, mundos de otra versión |
| D101–D104 | Planetas listos, modos del mapa, mapa 3D confirmado, rótulos como imagen |
| **D105 · D106** | **Nuevas:** tierra cultivable calibrada contra la Tierra · el ajuste de alturas no cambia |

## 5. Métricas
| Métrica | Antes (P2) | Después (P3) | Objetivo |
|---|---|---|---|
| Planetas con todo en verde (`ws geo`, 30) | 0 | **28** | ≥ 27 |
| Tests unitarios | 684 | 1.071, todos verdes | — |
| Playwright | 3 + 12 + 25 | 3 + 16 + 28. Acá falla solo la que abre Firefox (L-012) | — |
| Generar el mundo mediano en Node (M1 Pro) | 3,74 s | 9,4 s | ≤ 12 s (D76) |
| Generar el mundo mediano en Chrome | — | 8,3 s | ≤ 20 s |
| ms por año simulado (prom. / p95) | 1,38 / 1,99 | 1,86 / 2,33 | ≤ 10 / ≤ 25 |
| Corrida completa a máx. en Chrome | 19,07 s | 31,4 s¹ | ≤ 3 min |
| Tareas largas en la corrida | 0 | 0 | Ninguna nueva |
| Recorrido del mapa de 15 s, doble densidad | — | 60 fps, 0 tirones (P3.13) | 60 fps |
| "Crear": JS principal | 299 kB | 320 kB | ≤ 340 kB |
| Huella del contenido | `15186f8acc4f4229` | `d31e516d8309f978` | Justificada |
| Archivo de historia, semilla 1 | 5,7 MB | 11,3 MB¹ | ≤ 20 MB |

¹ La semilla 1 tiene ahora 103.000 eventos, casi el triple que las semillas 3 y 10, que pesan 4,8 y 5,8 MB.

### Población: mundos dentro de la banda del Apéndice A (30 semillas de continentes)
| | 10.000 a.C. | 5000 | 3000 | 1000 a.C. | año 1 | 1000 | 1500 | 1800 | 1900 |
|---|---|---|---|---|---|---|---|---|---|
| P2 | 16 | 9 | 7 | 5 | 21 | 22 | 18 | 0 | 0 |
| P3 sin recalibrar (0.8.0) | 21 | 10 | 12 | 15 | 16 | 8 | 0 | 0 | 0 |
| **P3 (0.9.0)** | 19 | 5 | 4 | 4 | **25** | **26** | 18 | 0 | 0 |

**Cómo leerlo:** la población vuelve al nivel de P2, que era la meta (D56). Desde el año 1 queda igual o
mejor; antes, los mundos siguen creciendo demasiado pronto y quedan un poco por debajo de P2. Ninguna
versión llega a las bandas de 1800 y 1900. Eso es de P4 y P5.

## 6. Evidencia
- **Checkpoint 4:** `docs/phases/P03/checkpoint-4.md`, con la app y seis mundos de tipos distintos.
- Checkpoints anteriores: `checkpoint-1.md` (relieve), `checkpoint-2.md` (clima) y `checkpoint-3.md`
  (maquetas).
- Líneas base nuevas: `geo-baseline.json`, `health-baseline.json` y `bench-baseline.json`.
- Para regenerar los mapas: `pnpm ws geo --seeds 30 --maps`.

### La Tierra con nuestras reglas (`ws earth`)
| Qué | Modelo | Real |
|---|---|---|
| Lluvia en 27 regiones | Correlación 0,84 · error típico ×1,57 | GPCP (NOAA) |
| Tierra apta para cultivo | 28 % | ≈ 27 %: más de 4.000 M ha según la FAO² |
| Tierra sobre 2.000 m | 10 % | Es el dato de entrada; los mundos dan 5 a 15 % |

² Leído en un extracto del informe [SOLAW 2025][fao], no en el informe completo.

### Revisión visual contra los errores del proyecto anterior (H-13), 30 planetas
- [x] Sin franjas horizontales: los biomas siguen la latitud, cortados por montañas, costas y lluvia. La
  fila típica tiene 53 % de un mismo bioma; la Tierra, 55–59 %
- [x] Cordilleras anchas y ramificadas, no de una línea. En algunas pangeas, de lejos, parecen cintas
  en "Y"
- [x] Sin "gusanos" de tierra cruzando el océano
- [x] Lagos: la mediana es 105 por mundo, pero ocupan 0,6 % de la tierra
- [x] Los seis tipos de mapa se distinguen de un vistazo

## 7. Criterios de salida
- [x] `ws geo` en verde en 28 de 30. Fallan mar interior 5 (desierto en la franja: 66 %, se pide 70) y
  pangea 14 (cordilleras en bordes que chocan: por menos de un punto)
- [x] Mundo mediano ≤ 20 s en Chrome: 8,3 s
- [ ] Mundo mediano ≤ 20 s en Firefox: **lo mide Cristian** (L-012)
- [x] 0 choques de color y 0 invariantes rotos en 80 historias: 30 de continentes y 10 de cada uno de los
  otros cinco tipos
- [x] ⚠️ Ningún mundo sin estados en el año 1: se cumple en las 30 semillas del criterio (mínimo 31
  estados) y en 49 de las 50 extra. **Falla la pangea 8**, que no tiene estados hasta cerca del 500 d.C.
- [ ] **Revisión visual de Cristian** (6 semillas)
- [x] E2E, axe, zoom al 200 % y galería en verde en Chromium; "Crear", 320 kB. La E2E entre dos navegadores
  espera al CI
- [ ] Determinismo: idéntico en Node y Chromium; Firefox y WebKit los corre el CI. Golden actualizado: la
  tabla de tierra cultivable cambia todos los mundos (D105)
- [ ] CI verde: corre al subir la rama
- [x] Bench dentro del presupuesto, REPORT, documentos y prompt de P4 al día

## 8. Deuda técnica y pendientes
| Ítem | Impacto | Cuándo se paga |
|---|---|---|
| Firefox y Safari sin medir | No sabemos si Firefox entra en 20 s, ni por qué Safari tardó 19 s al recargar en P1 | Cristian, en este checkpoint |
| **La política se congela** cuando la población llega a su techo | En un mundo chico, más de 20 guerras por milenio y casi ninguna provincia cambia de manos. Ya pasaba en P1 | P7 (crisis internas) y P9 (guerras) |
| **La agricultura es un sorteo anual** | 1 de cada 20 pangeas y 1 de cada 100 de los otros mapas llega al año 1 sin estados (estimado) | P4.4, domesticación |
| La población crece muy pronto y se estanca cerca del año 1 | Nada mueve el techo: falta riego, especies y técnicas | P4 y P5 |
| Fertilidad, especies, yacimientos y estaciones no tienen efecto | Se ven, pero no cambian la historia | P4 y P6 |
| El hielo no frena a nadie | Hay gente donde había glaciares | P4, con la migración |
| El mapa abre donde hay tierra, no donde hay gente | En algunos mundos la primera vista no muestra ningún estado | P4.11, con los modos nuevos |
| Ríos con espinas cortas en diagonal; muy de cerca, cortados en laderas empinadas | Se nota con el zoom al máximo | P12 |
| A 640 px de ancho, las dos primeras fechas de la línea de tiempo se tocan | Solo en ventana muy angosta | P12 |
| "Termina la hambruna" sin su comienzo | Viene de P1 | P4 |
| `ws` ignora en silencio un parámetro que no existe | Se puede medir otra cosa sin notarlo (L-055) | Cuando se toque la CLI |
| La base del bench del CI es de P1 | El worldgen cambió: puede marcar una regresión falsa | Al subir la rama, desde el artefacto `bench-ci` |

## 9. LEARNINGS nuevos
L-036 a L-055 en `docs/LEARNINGS.md`. Las que más cambian cómo se trabaja:
- L-037 · Un test que pasa a la primera no prueba nada hasta romper el código
- L-042 · Dos versiones del motor se comparan en semillas nuevas
- L-046 · Una medida que da bien no reemplaza mirar el mapa
- L-053 · Una verificación puede estar mirando otra cosa
- L-054 · Antes de mover una perilla, comparar el dato de entrada con la Tierra

## 10. Documentos actualizados
- [x] `docs/model.md` v1.2
- [x] `docs/DEVELOPMENT_PLAN.md`: no hizo falta (no cambió el alcance de las fases)
- [x] `docs/decisions.md` (D75–D106) y ADR-009
- [x] `docs/STATUS.md`
- [x] `docs/prompts/P04-gente.md`
- [x] `CLAUDE.md` (`ws geo`, `ws earth`, líneas base)
- [x] `docs/design-system.md` (modos, rótulos, biomas, `Disclosure`)

## 11. Recomendación para la próxima fase
- **Empezar P4 por el alimento, no por la gente:** especies, fertilidad y riego son lo que tiene que
  mover el techo de población. Con eso, calibrar la demografía es ajustar; sin eso, es tapar.
- **Decidir temprano si los nombres de lugares son estado.** Hoy son del mundo; con idiomas van a
  cambiar con la historia, y eso toca el formato de guardado.
- **Usar las provincias que el mar aísla** para probar que culturas e idiomas se separan: es el caso
  donde la respuesta es obvia (L-044).

[fao]: https://openknowledge.fao.org/server/api/core/bitstreams/889f7d6d-4d61-40eb-88f9-fddfc44bc817/content/state-of-the-worlds-land-and-water-resources-for-food-and-agriculture-2025-2025/role-producers-agrifood-transformation.html
