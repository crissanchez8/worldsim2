# REPORT — P02 · Dirección de diseño y Design System

| | |
|---|---|
| **Fecha de cierre** | 2026-12-29 |
| **Estado** | ✅ Cerrada el 2026-12-29 (OK de Cristian); el merge a `main` espera su revisión del PR #3 |
| **BRIEF** | `docs/phases/P02/BRIEF.md` (aprobado el 2026-10-21, D58–D67) |
| **PR / rama** | https://github.com/crissanchez8/worldsim2/pull/3 · `phase/p02-diseno` |
| **Preview** | https://phase-p02-diseno.worldsim2.pages.dev · galería en `/tools/gallery/` · maquetas en `/tools/design/` |

## 1. Resumen
worldSim2 tiene identidad visual propia, **Atlas suizo**, y un Design System que la hace cumplir:
- tokens con el contraste probado, componentes, gráficos, íconos, símbolos de mapa y una galería con
  accesibilidad verificada en el CI;
- una paleta política de 12 colores que nunca pinta igual a dos estados vecinos: 0 choques en 30
  mundos, y el 91 % de los estados conserva su color toda la historia;
- toda la app de P1 re-vestida con esas piezas, con la misma estructura y sin costo apreciable en la
  corrida;
- una guía de voz es/en, reglas de accesibilidad y el paso a paso para agregar un componente.

El motor no cambió: misma versión (0.1.3) y mismos mundos.

## 2. Tareas
| Tarea | Estado | Notas |
|---|---|---|
| P2.1 Investigación y anti-referencias | ✅ hecha | `docs/design/research.md`, `docs/PRODUCT.md` |
| P2.2 Tres direcciones 🎨 | ✅ hecha | Grabado, Observatorio y Atlas suizo, sobre renders reales |
| P2.3 Elección 🔶 | ✅ hecha | C · Atlas suizo (D68); el nombre sigue siendo worldSim2 (D69) |
| P2.4 Tokens y paleta política | ✅ hecha | K = 12 (D72); el algoritmo se hizo en una sesión paralela (D71) |
| P2.5 Componentes base | ✅ hecha | Controles simples nativos; Base UI para lo que flota (D73) |
| P2.6 Gráficos | ✅ hecha | Línea, área y barras sobre uPlot, con vista de tabla |
| P2.7 Íconos y símbolos | ✅ hecha | Lucide (ISC, acreditado) + símbolos propios |
| P2.8 Layout shell | ✅ hecha | Paneles plegables y mapa de atajos |
| P2.9 Galería 🎨 | ✅ hecha | 17 páginas; checkpoint 2 aprobado |
| P2.10 Documentación | ✅ hecha | `docs/design-system.md` v1.0 |
| P2.11 Re-vestir la rebanada | ✅ hecha | Checkpoint 3 aprobado |
| P2.12 Cierre | ✅ hecha | OK de Cristian el 2026-12-29 |

## 3. Desvíos respecto del BRIEF
- **Dirección:** se eligió C; la recomendación de Claude era A (D68).
- **Paleta:** el choque entre colores se mide sobre el color ya mezclado con la tierra, no sobre el
  valor escrito (D72).
- **Componentes:** radios, deslizador, campo de texto y progreso son nativos, por peso (D73).
- **Cambia respecto de P1:**
  - las listas de gobernantes y guerras pasaron del inspector a la ficha;
  - los atajos corren solo en la vista en vivo, y los de una tecla se pueden apagar;
  - ←/→ mueven solo el tiempo; la cámara usa W, A, S, D, Q, E, + y −;
  - borrar un mundo pide confirmación.
- **Después del checkpoint 3,** la auditoría de cierre cambió cosas que Cristian todavía no vio: están
  en §6.

## 4. Decisiones tomadas en la fase
| # | Decisión |
|---|---|
| D58–D67 | BRIEF: tres direcciones, un solo tema, Base UI, tokens en TS, galería propia, color político como vista derivada, alcance, nombre, dependencias, ficha en dos columnas |
| D68 · D69 | Atlas suizo · el nombre no cambia |
| D70 · D71 | Herramientas de diseño para toda la UI · merge de la paleta política |
| D72 · D73 | Paleta final K = 12 · nativo primero |
| D74 | Voz: voseo en español, inglés de Estados Unidos (confirmada en el cierre) |

## 5. Métricas
| Métrica | Antes (P1) | Después (P2) | Objetivo |
|---|---|---|---|
| Tests unitarios | 567 | 684, todos verdes | — |
| Playwright | 3 de determinismo + 12 de la web | 3 + 12 + 25 de la galería (1 omitida a propósito en Firefox) | — |
| ms por año simulado (prom. / p95) | 1,43 / 2,1 | 1,38 / 1,99 | ≤ 10 / ≤ 25 |
| Generación del mundo mediano (Node, M1 Pro) | 3,8 s | 3,74 s | ≤ 20 s |
| Corrida completa a máx. en Chrome¹ | 18,84 s | 19,07 s (+1,2 %) | ≤ +10 % |
| Tareas largas en la corrida¹ | 0 | 0 | Ninguna nueva |
| Cuadro a 2560 × 1440, p50¹ | 1,1 ms | 1,7 ms | 16,7 ms |
| "Crear": JS principal | 298 kB | 299 kB | ≤ 340 kB |
| "Crear": todo el JS que baja | 499 kB | 517 kB | — |
| "Crear": fuentes | 0 | 47 kB | ≤ 120 kB |
| Salud, 30 semillas | — | 0 invariantes rotos; igual a la línea base de P2 | Sin regresiones |
| Hash de contenido | `15186f8acc4f4229` | igual | Sin cambios |

¹ Medido en P2.11, con los dos builds seguidos en la misma máquina. Los arreglos de la auditoría son
de textos, disposición en ventana angosta y teclado: no se volvió a medir.

**Las bandas históricas del Apéndice A siguen sin cumplirse** (población 0/30 en 1800 y 1900; duración
a 1× con mediana de 15 min en 30 semillas). Es la deuda de calibración de P1 (D56) y no cambió.

## 6. Evidencia
**Capturas** en `docs/phases/P02/img/`: `app-crear.jpg`, `app-vivo.jpg`, `app-resumen.jpg`,
`app-ficha.jpg`, `app-vivo-zoom200.jpg`, y las de las tres direcciones. Paleta política: `paleta-politica.md` y
`health-paleta.md`.

### Auditoría de cierre (`impeccable`, `ui-ux-pro-max`, `frontend-design`)
La hizo Claude sobre el build. El detector automático de `impeccable` da 0 hallazgos en la app, el
Design System y la galería. Puntaje después de corregir, con la rúbrica de `impeccable` (es una
autoevaluación):

| Dimensión | Puntaje | Por qué |
|---|---|---|
| Accesibilidad | 3/4 | AA con tests y axe en 0; falta probar con un lector de pantalla real |
| Rendimiento | 4/4 | Sin tareas largas; carga dentro del presupuesto |
| Adaptación | 3/4 | De 1280 a 2560 px y zoom al 200 %; el teléfono queda fuera de v1 |
| Tokens | 4/4 | Cero colores literales en la app, con test; un solo tema (D59) |
| Anti-patrones | 4/4 | Checklist completa |
| **Total** | **18/20** | |

**Encontrado y corregido:**
| Gravedad | Problema | Arreglo |
|---|---|---|
| P1 | Al 200 % de zoom se cortaban el inspector, los gráficos y "Importar" (WCAG 1.4.4) | Una columna por debajo de 1000 px; el E2E lo verifica en las 4 pantallas |
| P1 | El mapa no se podía acercar con teclado (WCAG 2.1.1) | Teclas + y −, en la ayuda y con test |
| P1 | Un gobernante figuraba como heredero de su propio estado (deuda de P1) | La app ya no lo muestra; el estado del motor no cambia; test con un mundo real |
| P2 | Una ficha abierta desde el resumen podía decir "Todavía no existe a esta fecha" | Si a esa fecha no existe, abre "Al final" |
| P2 | El "porqué" de un asentamiento repetía el dato, y el de un personaje no explicaba nada | El asentamiento muestra de dónde sale su fracción urbana base; en el personaje se llama "Sucesión" |
| P2 | "Muerte: vive", "Gobernó" para quien gobierna, "en provincia 128", "1 años", "Quedan 1 estados" | Filas y textos corregidos |
| P3 | La oración de una batalla se cortaba en la lista de eventos | Más corta: "Ichoha y Moja combaten en la provincia 128" |
| P3 | El número podía quedar separado de "a.C." o de "%" | Espacio duro |

### Checklist anti-slop
- [x] Ningún gradiente que no sea una rampa de datos
- [x] Ningún panel translúcido ni desenfoque sobre el mapa
- [x] Íconos SVG de un solo set; cero emojis
- [x] Sin tarjetas en grilla ni cajas dentro de cajas
- [x] Rojo solo para lo actual, lo seleccionado o un error (en el mapa, también las batallas recientes)
- [x] Sin rótulos en mayúsculas sobre cada bloque ni numeración de adorno
- [x] Sin franja lateral de color en ítems de lista
- [x] Sombra solo en lo que flota
- [x] Cada gráfico titula con su conclusión, verificada contra los datos
- [x] Datos reales del motor, con unidad
- [x] Al 200 % de zoom nada se corta; todo se puede hacer sin mouse; cada dato leído tiene sentido
- [x] Revisada con `ui-ux-pro-max`, `frontend-design` e `impeccable`

## 7. Criterios de salida
- [x] Dirección elegida y registrada; nombre decidido (D68, D69)
- [x] Contraste AA del 100 % de los pares documentados, con test validado con mutaciones: el par de
  texto más justo da 5,0:1 y el no textual, 3,5:1
- [x] Rampas con luminosidad monótona y distinguibles en las 3 simulaciones de daltonismo (test)
- [x] Paleta política: 0 choques en ningún año de 30 mundos medianos; 91,0 % nunca cambia de color
  (objetivo ≥ 90 %; peor semilla, 87,1 %)
- [x] Galería completa, navegable por teclado, con 0 violaciones de axe en el CI (25/25)
- [x] App: 0 violaciones serias o críticas de axe en crear, vivo, resumen y ficha
- [x] Auditoría `impeccable` y checklist anti-slop (§6)
- [x] Rebanada sin regresiones: E2E verde en Chromium y Firefox, cero errores de página, es/en completos
- [x] Rendimiento: presupuestos de "Crear", corrida y bench cumplidos (§5)
- [x] `packages/ui` sin imports del motor y sin colores literales en la app (dependency-cruiser y test)
- [x] Salud sin regresiones y bench dentro del presupuesto
- [x] CI verde en `d25034e`, el último commit con cambios de la fase (después solo se registró el cierre)
- [x] REPORT, documentos actualizados y prompt de P3 refrescado
- [ ] ⚠️ **Safari:** Claude no pudo probarlo (L-012) y Cristian no detalló en qué navegadores hizo el
  recorrido del checkpoint 3

## 8. Deuda técnica y pendientes
| Ítem | Impacto | Cuándo se paga |
|---|---|---|
| Fronteras escalonadas de lejos y ríos en diagonal recta | Se nota en el mapa político | P3 (ríos, provincias, P3.13) y P12 |
| Provincias sin nombre ("provincia 128") | Eventos y fichas poco memorables | Provisorios en P3.10; propios en P4 |
| "Termina la hambruna" sale sin su comienzo: 14.775 finales contra 7.015 comienzos por mundo | La lista de eventos cuenta finales de hambrunas que nunca anunció | P4: los dos eventos usan umbrales de importancia distintos. Es del motor, fuera de P2 |
| Sin prueba con lector de pantalla real | Los roles están verificados, la experiencia no | Antes de publicar (P13) |
| La fracción urbana base (8 %) no explica por sí sola la real (16 %) | El porqué queda a mitad de camino | P4, con la demografía |
| Bandas históricas y duración a 1× | Ritmo de la reproducción | P4/P5 (D56) |

## 9. LEARNINGS nuevos
L-025 a L-035 en `docs/LEARNINGS.md`. Las que más cambian cómo se trabaja:
- L-028 · Una paleta se valida como se ve, no como se escribe
- L-032 · axe en verde no quiere decir que se vea bien ni que se use bien
- L-034 · Una medición de "antes" vale solo si se tomó en las mismas condiciones
- L-035 · Antes de cerrar una pantalla: zoom al 200 %, sin mouse y leyendo cada dato

## 10. Documentos actualizados
- [x] `docs/design-system.md` (v1.0) y `docs/PRODUCT.md`
- [x] `docs/model.md` (semántica de `colorSeed`)
- [x] `docs/DEVELOPMENT_PLAN.md`: no hizo falta (no cambió el alcance de las fases)
- [x] `docs/decisions.md` (D58–D74)
- [x] `docs/STATUS.md`
- [x] `docs/prompts/P03-planeta.md`
- [x] `CLAUDE.md` (galería y maquetas)

## 11. Recomendación para la próxima fase
- **Empezar P3 por medir la erosión:** el worldgen usa 3,7 de los 20 s, pero es la tarea que puede
  obligar a cambiar de tecnología.
- **Sumar los biomas al Design System antes de pintarlos:** pasar de 9 a unas 14 clases distinguibles
  con daltonismo es una restricción de diseño que condiciona el set final (🔶).
- **Volver a correr la paleta política después de P3.10:** otro grafo de provincias puede tener más
  vecinos por estado (hoy el máximo es 12).
- **Re-medir Safari:** la recarga de 19 s de P1 sigue sin explicación.
