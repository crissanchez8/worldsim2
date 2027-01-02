# LEARNINGS

> Errores, fricciones y supuestos equivocados que no se repiten. Se leen **al inicio de cada
> sesión**. Los recurrentes se promueven a reglas en `CLAUDE.md`.

## Cuándo registrar
- Un problema que costó más de ~30 min o requirió retrabajo.
- Una corrección o queja de Cristian (aunque sea chica).
- Una fricción del flujo de trabajo (algo que hubo que pedir dos veces, un paso olvidado).
- Un supuesto que resultó falso.
- Una herramienta o técnica que falló de forma no obvia.

## Formato
```
### L-NNN · Título corto
- **Fecha / fase:** AAAA-MM-DD · PNN
- **Origen:** Cristian | observación propia
- **Contexto:** qué estaba haciendo
- **Qué pasó:** el síntoma
- **Causa raíz:** por qué pasó de verdad
- **Regla:** qué hago distinto a partir de ahora (imperativo, verificable)
- **Cómo detectarlo antes:** señal temprana o chequeo
- **Promovido a CLAUDE.md:** sí/no
```

---

## Registro

### L-001 · Las opciones sin pros/contras no le sirven a Cristian
- **Fecha / fase:** 2026-10-14 · pre-P0
- **Origen:** Cristian
- **Contexto:** entrevista inicial; le ofrecí elegir referencias y plataforma con descripciones de una línea.
- **Qué pasó:** no pudo decidir y tuvo que pedir el detalle de pros/contras, recomendación y qué no hacer.
- **Causa raíz:** asumí que conocía los trade-offs de motores de juego y referencias de diseño.
- **Regla:** toda decisión técnica o de diseño se presenta con tabla de opciones + pros/contras + recomendación explícita + "qué no recomiendo y por qué", **desde la primera vez**. Si ninguna opción encaja, proponer un híbrido.
- **Cómo detectarlo antes:** si una opción requiere conocimiento especializado para elegirla, necesita comparación.
- **Promovido a CLAUDE.md:** sí (contrato, punto 3).

### L-002 · Nivel de detalle del plan por debajo de lo esperado
- **Fecha / fase:** 2026-10-14 · pre-P0
- **Origen:** Cristian
- **Contexto:** primer plan (v0.1) con fases de una línea y criterios generales.
- **Qué pasó:** pidió un plan con subtareas por entregable, decisiones, criterios de salida y gates, y compartió un plan de referencia de otro proyecto.
- **Causa raíz:** no pregunté qué formato y profundidad esperaba para un entregable de planificación.
- **Regla:** para entregables de planificación o documentación, usar por defecto el formato detallado (tareas numeradas `PN.M` con subtareas, 🔶 decisiones con recomendación, criterios de salida verificables, riesgos). Si hay un documento de referencia del usuario, seguir su nivel de detalle.
- **Cómo detectarlo antes:** si un ítem del plan no se puede verificar como hecho/no hecho, le falta detalle.
- **Promovido a CLAUDE.md:** no (cubierto por las plantillas).

### L-003 · El nombre que usa el usuario no siempre es la ruta real
- **Fecha / fase:** 2026-10-14 · pre-P0
- **Origen:** observación propia
- **Contexto:** Cristian llamó "world-history-sim" al proyecto anterior; la carpeta era `human-history-simulator`.
- **Qué pasó:** lo resolví listando el Escritorio, pero pude haber asumido mal.
- **Regla:** verificar en el sistema de archivos los nombres y rutas que menciona el usuario antes de actuar; si hay ambigüedad, preguntar.
- **Cómo detectarlo antes:** el nombre mencionado no aparece literal en el filesystem.
- **Promovido a CLAUDE.md:** no.

### L-004 · Un test de lint que deriva sus casos de la config que prueba no prueba nada
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia (prueba de mutación)
- **Contexto:** P0.3, test de que el lint de determinismo falla con cada API prohibida.
- **Qué pasó:** los casos se generaban desde `MATH_ALLOWED` / `FORBIDDEN_GLOBALS`; al agregar `sin` a la allowlist o borrar `process`, el test seguía verde.
- **Causa raíz:** el oráculo del test era el mismo código bajo prueba (autorreferencia).
- **Regla:** los tests de reglas de seguridad/determinismo usan **listas canónicas propias** (independientes de la config) + una aserción de igualdad exacta sobre la allowlist; y se valida cada test nuevo de este tipo con **una mutación manual** (aflojar la regla → el test debe fallar).
- **Recurrencia (P0.9):** el test "orden de alta no importa" de los modificadores tampoco detectaba la mutación: el rango del stat acotaba los resultados y los topes aleatorios aplanaban las diferencias. Ampliación de la regla: el caso de prueba tiene que hacer **observable** la propiedad (sin acotar, sin operaciones que la oculten, permutaciones reales).
- **Recurrencia (P2.4):** dos reglas del coloreo político tenían test y la mutación pasaba igual: otra regla corregía el error después (nacer sin mirar vecinos lo "arreglaba" la regla de expansión), o el mundo de prueba no tenía el caso (ningún cambio de color en 4000 años). La mutación se corre por regla y hay que mirar **qué** test falla: si no es el de esa regla, falta un caso.
- **Cómo detectarlo antes:** si el test importa la lista que define qué está prohibido y solo itera sobre ella, sospechar.
- **Promovido a CLAUDE.md:** no (si se repite, sí).

### L-005 · "latest" de npm no siempre es compatible con el resto del stack
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia
- **Contexto:** P0.2, fijando versiones del monorepo.
- **Qué pasó:** TypeScript `latest` es 7.0 (compilador nativo), pero typescript-eslint 8.x declara `typescript <6.1`.
- **Causa raíz:** asumir que las últimas versiones de cada herramienta son compatibles entre sí.
- **Regla:** antes de fijar versiones, revisar `peerDependencies` de las herramientas que se enchufan entre sí (`npm view <pkg> peerDependencies`); fijar con `catalog:` y anotar el motivo en `pnpm-workspace.yaml` cuando se queda atrás de latest.
- **Cómo detectarlo antes:** cambio de versión mayor reciente en una herramienta "base" (TS, ESLint, Vite).
- **Promovido a CLAUDE.md:** no.

### L-006 · Verificar la UI en el navegador aunque sea un placeholder
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia
- **Contexto:** P0.2, toggle es/en de la página placeholder.
- **Qué pasó:** typecheck, lint y tests verdes, pero la página quedaba en blanco: loop infinito (`changeLanguage` dentro de un `useEffect` que dependía de `t`, que cambia en cada `languageChanged`).
- **Causa raíz:** dos fuentes de verdad para el idioma (estado de React + i18next) sincronizadas con un efecto.
- **Regla:** (1) toda UI se abre en el navegador y se revisa la consola antes de commitear; (2) el idioma activo vive solo en i18next: la UI lo lee de `i18n.resolvedLanguage` y lo cambia con `changeLanguage` en el handler, nunca en un efecto.
- **Cómo detectarlo antes:** un `useEffect` que llama a algo que emite eventos que a su vez cambian sus dependencias.
- **Promovido a CLAUDE.md:** no.

### L-007 · Buffers que crecen: probar por encima de la capacidad inicial
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia (bench de P0.7)
- **Contexto:** `ByteWriter` del serializador, con capacidad inicial de 1 KiB.
- **Qué pasó:** `this.view.setFloat64(this.reserve(8), v)` escribía en la vista VIEJA cuando `reserve` agrandaba el buffer (JS evalúa `this.view` antes que los argumentos). Los tests pasaban porque ningún estado de prueba superaba 1 KiB; lo encontró el bench con 615 KiB.
- **Causa raíz:** orden de evaluación + tests que nunca ejercitaban el crecimiento.
- **Regla:** (1) en estructuras que se reasignan, obtener el offset/recurso en una sentencia y usar el campo después; (2) todo test de una estructura con capacidad inicial incluye un caso que la supera varias veces.
- **Cómo detectarlo antes:** un método que reemplaza un campo y se llama como argumento de otro método de ese mismo campo.
- **Promovido a CLAUDE.md:** no.

### L-008 · Un reemplazo por script que no encuentra el texto falla en silencio
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia (profiling de P0.7)
- **Contexto:** apliqué el camino rápido de serialización con `str.replace` en Python.
- **Qué pasó:** Prettier ya había partido la llamada en varias líneas; el reemplazo no matcheó y el camino rápido nunca existió. El test "rápido = lento" pasaba porque ambos usaban el lento.
- **Causa raíz:** `str.replace` devuelve el texto sin cambios si no hay match; no verifiqué que se aplicara.
- **Regla:** para editar código existente usar la herramienta Edit (falla si no encuentra el texto); si uso scripts, `assert old in s` antes de cada reemplazo. Todo test que compara dos caminos se valida con una mutación en cada camino.
- **Cómo detectarlo antes:** un cambio de rendimiento que no cambia las mediciones.
- **Promovido a CLAUDE.md:** no.

### L-009 · Medir rendimiento contra el dev server invalida corridas
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia (spike A, P0.13)
- **Contexto:** recorridos de 60 s del spike de terreno contra `vite dev`.
- **Qué pasó:** edité código mientras corría la medición; el HMR de Vite recargó la página en
  medio de dos corridas y tuve que tirarlas.
- **Causa raíz:** el dev server reacciona a cualquier cambio en disco; además sirve código sin
  minificar, que no es lo que se despliega.
- **Regla:** las mediciones de rendimiento corren contra el **build** (`vite build` + `vite
  preview`), nunca contra `vite dev`; no se reconstruye el build durante una corrida.
- **Cómo detectarlo antes:** una URL de medición con el puerto del dev server.
- **Promovido a CLAUDE.md:** no.

### L-010 · "60 fps" en headless o con el timer de WebGL no prueba que la GPU dé abasto
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia (spike A, P0.13)
- **Contexto:** medición del terreno sin ventana visible (el navegador integrado oculto no corre
  `requestAnimationFrame`), con Chrome headless por CDP.
- **Qué pasó:** en WebGL2 a dpr 2 el contador daba 60 fps, pero el timer de GPU
  (`EXT_disjoint_timer_query` vía ANGLE/Metal) marcaba 20,6 ms en p95. Las dos cifras no podían
  ser ciertas a la vez.
- **Causa raíz:**
  - headless tiene un reloj de cuadros virtual de 60 Hz;
  - los timers de GPU (WebGL sobre ANGLE/Metal y también los timestamps de WebGPU) sobrestiman:
    el estrés muestra que ×4 escenas entran en un cuadro de 16,7 ms aunque el timer sume 34 ms.
    La hipótesis más probable es que miden latencia de pase (esperas y solapamiento), no
    ocupación de la GPU.
- **Regla:**
  - toda medición de fps lleva un **control cruzado de la cola de GPU**: fences en WebGL2,
    `queue.onSubmittedWorkDone()` en WebGPU. Si los cuadros en vuelo no pasan de 1–2, la GPU da
    abasto;
  - el **margen** se mide por estrés (dibujar la escena N veces por cuadro hasta que caen los
    fps), no con timers de GPU;
  - los fps de headless no se reportan sin esos dos controles.
- **Cómo detectarlo antes:** tiempo de GPU p95 mayor que el período del cuadro con 0 tirones.

### L-011 · Un resumen con grep puede esconder la falla
- **Fecha / fase:** 2026-10-15 · P0
- **Origen:** observación propia
- **Contexto:** filtré la salida de `pnpm check` con `grep` buscando "Tasks", "error" y "violations".
- **Qué pasó:** `prettier --check` falló primero y cortó la cadena; ninguna línea matcheó y el resumen vacío parecía un éxito.
- **Causa raíz:** el filtro solo buscaba señales de éxito y algunas de falla, no el código de salida.
- **Regla:** al filtrar salidas de comandos encadenados, incluir siempre `ELIFECYCLE`/`exit code` y, ante un resumen vacío o incompleto, mirar la cola completa (`tail`) antes de concluir.
- **Cómo detectarlo antes:** el resumen no muestra las tres etapas esperadas (typecheck, lint, test).
- **Promovido a CLAUDE.md:** no.

### L-012 · WebKit de Playwright 1.64.1 no arranca en macOS 26.0
- **Fecha / fase:** 2026-10-16 · P0
- **Origen:** observación propia (spikes B y C)
- **Contexto:** medir el spike B y correr el spike C en los tres motores con Playwright.
- **Qué pasó:** `webkit.launch()` + `newPage()` termina en *segmentation fault* (headless y con ventana, dentro y fuera del sandbox) con el build `webkit-mac-26-arm64` v2370 en macOS 26.0 (25A354).
- **Causa raíz:** incompatibilidad del build de WebKit de Playwright con esta versión de macOS (no es del proyecto: falla un `setContent` mínimo).
- **Regla:** WebKit se prueba en el CI sobre Linux; Safari real lo verifica Cristian a mano. Los scripts de medición toleran que un navegador no arranque y lo reportan.
- **Recurrencia (2026-12-27, P2):** en macOS 27.2 tampoco arranca el Firefox de Playwright 1.64.1 ("Could not find profile folder", también con otro `TMPDIR`). El E2E local queda en Chromium; Firefox lo cubre el CI.
- **Cómo detectarlo antes:** probar un arranque mínimo de cada navegador apenas se instala Playwright.
- **Promovido a CLAUDE.md:** no.

### L-013 · Una cadena con `;` sigue aunque el chequeo falle
- **Fecha / fase:** 2026-10-16 · P0
- **Origen:** observación propia (recurrencia de L-011)
- **Contexto:** `pnpm check ...; git add … && git commit … ; git push`.
- **Qué pasó:** los tests de dos spikes fallaron (Vitest levantaba el spec de Playwright; un timeout con la máquina cargada) y igual se commiteó y se subió.
- **Causa raíz:** separar con `;` el chequeo del commit; el grep del resumen no frena nada.
- **Regla:** chequeo y commit se encadenan con `&&` (o se verifica `exit=$?` antes de commitear); nunca `;` entre un chequeo y una acción que publica.
- **Cómo detectarlo antes:** un `;` después de `pnpm check` en el mismo comando que un `git push`.
- **Promovido a CLAUDE.md:** sí (regla de "verificar antes de publicar"; ver Convenciones).

### L-014 · Lo que funciona en mi checkout puede no existir en un clon limpio
- **Fecha / fase:** 2026-10-16 · P0
- **Origen:** observación propia (CI)
- **Contexto:** el build del spike C escribe `public/expected.json`, que está en `.gitignore`.
- **Qué pasó:** en mi máquina `public/` existía; en el CI (clon limpio) no, y el build falló en dos jobs.
- **Causa raíz:** una carpeta cuyo único contenido está ignorado no viaja con git.
- **Regla:** los generadores crean sus carpetas (`mkdirSync(..., { recursive: true })`); ante un cambio de build, probar en un clon nuevo (`git clone . /tmp/x && pnpm i --frozen-lockfile && pnpm build`).
- **Cómo detectarlo antes:** un archivo generado en una carpeta que no tiene ningún archivo versionado.
- **Promovido a CLAUDE.md:** no.

### L-015 · `expect(fn).not.toThrow(Clase)` pasa si se lanza OTRO error
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.0, test de propiedades del ledger)
- **Contexto:** el test de propiedades verificaba cada tick con `expect(() => sim.step()).not.toThrow(InvariantError)`.
- **Qué pasó:** revisándolo, sospeché que un `LedgerError` (u otro) no haría fallar el test; lo confirmé con una prueba mínima en Vitest 5: `not.toThrow(A)` pasa cuando se lanza un `TypeError`.
- **Causa raíz:** la forma negada con clase solo afirma "no se lanzó un A", no "no se lanzó nada".
- **Regla:** para afirmar que algo no falla, usar `.not.toThrow()` sin argumentos; la forma con clase o mensaje se usa solo en positivo (`.toThrow(Clase)`).
- **Cómo detectarlo antes:** cualquier `.not.toThrow(` con argumento.
- **Promovido a CLAUDE.md:** no.

### L-016 · `Stream.sub(n)` reemplaza el sub-stream, no lo anida
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.1, semillas de provincias y de zonas marítimas)
- **Contexto:** `placeSeeds` recibía un stream y hacía `stream.sub(1)` adentro; las zonas marítimas le pasaban `…stream(worldgenProvinces).sub(2)` para tener azar propio.
- **Qué pasó:** revisando `core/rng` vi que `sub` crea un stream con ESE sub-id, descartando el anterior: `sub(2).sub(1)` es `sub(1)`. Provincias y mares habrían usado la misma secuencia (semillas correlacionadas, sin error visible).
- **Causa raíz:** asumí semántica de anidado ("sub-stream de un sub-stream") por el nombre.
- **Regla:** el sub-stream lo elige quien llama, con constantes nombradas por módulo (`SUB_…`); una función que recibe un `Stream` lo usa con `at(entidad, k)` y nunca vuelve a llamar a `sub`.
- **Cómo detectarlo antes:** un `.sub(` aplicado sobre un `Stream` que vino por parámetro.
- **Promovido a CLAUDE.md:** no.

### L-017 · Los tests que generan mundos fallan por timeout solo bajo `pnpm check`
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.3)
- **Contexto:** `pnpm check` salió con 1 sin error visible en el log filtrado; repetido, pasó. Después falló de nuevo con "Hook timed out in 10000ms" en el `beforeAll` de la rebanada.
- **Qué pasó:** solos, los tests de worldgen y de la simulación entran en los timeouts por defecto de Vitest (5 s por test, 10 s por hook); con Turborepo corriendo todos los paquetes en paralelo, no.
- **Causa raíz:** timeouts por defecto en tests que hacen trabajo pesado de verdad (generar un mundo, simular miles de años), sensibles a la carga de la máquina.
- **Regla:** todo archivo de tests que genera mundos o simula corridas largas fija `vi.setConfig({ testTimeout, hookTimeout })` explícitos y holgados; un "fallo sin error" en `pnpm check` se busca con `grep -E "FAIL|timed out"` en el log completo (L-011), no se reintenta a ciegas.
- **Cómo detectarlo antes:** un test que tarda más de ~1 s solo.
- **Recurrencia:** P1.4: el test de `ws run` con el worldgen real (`tools/cli`) pasó los 5 s cuando se sumó la corrida grabada de `packages/history` al paralelo. En el CI, el test del mapa completo de `spikes/terrain` (~4 s local) dejó el job `check` en rojo desde ce6ac27: el runner es más lento que la máquina local, así que "pasa local" no alcanza. P1.5: volvió en el CI con la batería del spike C (1,8 s local); se revisaron los tiempos de `pnpm check` y todo archivo con casos de más de ~1,5 s local quedó con timeout explícito.
- **Promovido a CLAUDE.md:** sí (2026-10-16, Convenciones).

### L-018 · El primer cuadro no se ve cuando `render()` vuelve
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.2, primera carga del mapa)
- **Contexto:** medía la carga hasta "primer `render` + un `requestAnimationFrame`" y aparte los cuadros de los 5 s siguientes.
- **Qué pasó:**
  - en un `restart` de Chrome (perfil con caché en disco), el "primer cuadro" salía a tiempo;
  - el cuadro siguiente tardaba **967 ms**: el mapa no se veía hasta ahí;
  - el tiempo de carga reportado mentía por casi 1 s.
- **Causa raíz:** `render()` solo envía. Con la caché de shaders fría, la compilación de los pipelines sigue en el proceso de GPU y bloquea los cuadros siguientes. Es la hipótesis más fuerte para el congelamiento de 8 s de Firefox visible en P0.
- **Regla:**
  - toda medición de carga espera a que la GPU termine: `device.queue.onSubmittedWorkDone()` en WebGPU, fence en WebGL2 (`waitGpuIdle`);
  - el precalentado se mide en dos partes, CPU (envío) y GPU (compilación);
  - siempre se registran los cuadros de los segundos posteriores a la carga (`settle`).
- **Cómo detectarlo antes:** un primer cuadro "rápido" seguido de un cuadro de cientos de ms.
- **Promovido a CLAUDE.md:** no.

### L-019 · El panel oculto del navegador integrado también frena los Workers
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.2)
- **Contexto:** abrir el build del mapa en el navegador integrado para verificarlo y capturarlo.
- **Qué pasó:**
  - `preview_start` con `vite preview` no arrancó (`getcwd: Operation not permitted`, igual que en P0);
  - con el panel oculto, `requestAnimationFrame` corrió a ~1,5 fps;
  - el worldgen del Worker tardó **13–28 s**, contra 3,8 s en Chrome headless.
- **Causa raíz:** el panel oculto estrangula la página entera: rAF, timers y Workers. El servidor de `preview_start` corre en un directorio que el sandbox no deja leer.
- **Regla:**
  - `vite preview` se levanta por Bash en segundo plano y el integrado se abre con `preview_start({url})`;
  - en el panel oculto solo se hacen verificaciones funcionales y capturas, nunca tiempos;
  - los tiempos y los fps se miden con `apps/web/scripts/measure-map.mjs` (Chrome por CDP, Firefox por BiDi), o los mide Cristian con la ventana visible.
- **Cómo detectarlo antes:** `tabs_context` dice "The Browser pane is currently hidden".
- **Promovido a CLAUDE.md:** no.

### L-020 · Comparar un `WorldStatic` con `toMatchObject` tarda segundos
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.2, tests del cliente del Worker)
- **Contexto:** un test resolvía la promesa del cliente con un mundo chico y lo comparaba con `resolves.toMatchObject({ world })`.
- **Qué pasó:** el test tardó 12 s y cayó por timeout; parecía un problema de la promesa.
- **Causa raíz:** el comparador recorre elemento por elemento los arrays del ráster (9 × 524.288 celdas en el chico).
- **Regla:**
  - en los tests, un mundo se compara por identidad (`toBe`) o por hash (`hashWorldStatic`), nunca con `toEqual` ni `toMatchObject`;
  - los tests que no necesitan un mundo real usan `createGridWorld`.
- **Cómo detectarlo antes:** un test sin trabajo pesado propio que tarda segundos.
- **Promovido a CLAUDE.md:** no.

### L-021 · Geometría armada a mano que no se ve, sin errores: el sentido de los triángulos
- **Fecha / fase:** 2026-10-16 · P1
- **Origen:** observación propia (P1.2, ríos)
- **Contexto:** cintas de río armadas por código (dos vértices por punto, quads entre pares).
- **Qué pasó:** con 344.648 vértices en la escena y ningún error en la consola, no se veía ni un río.
- **Causa raíz:**
  - el sentido de los triángulos depende del lado de la normal: la cara quedaba de espaldas a la cámara;
  - `MeshBasicNodeMaterial` descarta las caras traseras por defecto.
- **Regla:**
  - ante geometría propia invisible, revisar en este orden: `side` / sentido de los triángulos, esfera envolvente (desplazamiento en GPU), `visible` / `count`;
  - las cintas y los faldones usan `DoubleSide` o caras dobles.
- **Cómo detectarlo antes:** probar la capa con `side = DoubleSide` antes de buscar el error en el shader.
- **Promovido a CLAUDE.md:** no.

### L-022 · Un archivo que difiere solo en mayúsculas de otro rompe el typecheck en macOS
- **Fecha / fase:** 2026-10-17 · P1
- **Origen:** observación propia (P1.5, línea de tiempo)
- **Contexto:** el modelo puro estaba en `live/timeline.ts` y el componente iba a ser `live/Timeline.tsx`.
- **Qué pasó:** `tsc` falló con "differs from already included file name only in casing" y ESLint no encontró el archivo en el proyecto. En el disco de macOS (sin distinción de mayúsculas) son el mismo nombre; en el runner de Linux serían dos archivos.
- **Causa raíz:** nombrar el componente igual que el módulo de lógica, cambiando solo la mayúscula.
- **Regla:** el componente y su lógica pura llevan nombres distintos más allá de las mayúsculas (`timeline.ts` + `TimelineView.tsx`).
- **Cómo detectarlo antes:** un `import './X'` cuando ya existe `./x` en la misma carpeta.
- **Promovido a CLAUDE.md:** no.

### L-023 · Probar un protocolo de `postMessage` en Node sin copiar los mensajes engaña
- **Fecha / fase:** 2026-10-17 · P1
- **Origen:** observación propia (P1.5, Worker de simulación)
- **Contexto:** el test del motor del Worker le pasaba al espejo de la historia el mismo objeto `ready.data` que el Worker seguía usando.
- **Qué pasó:** el primer lote falló con "lote desde k = 1, se esperaba 121": el espejo y el Worker compartían los arrays, así que cada `append` se sumaba dos veces. En el navegador no pasa, porque `postMessage` copia.
- **Causa raíz:** el arnés de Node no reproducía la semántica de copia del canal real.
- **Regla:** los arneses de Node de un protocolo de Worker copian cada mensaje con `structuredClone` (en `apps/`; en los paquetes del motor, con una copia explícita, porque el lint prohíbe `globalThis`).
- **Cómo detectarlo antes:** un test que pasa un objeto "enviado" por referencia a otra instancia que lo modifica.
- **Promovido a CLAUDE.md:** no.

### L-024 · `useTranslation` cambia el objeto `i18n` al cambiar de idioma: un efecto que depende de él se re-ejecuta
- **Fecha / fase:** 2026-10-17 · P1
- **Origen:** observación propia (P1.6, recorrido en el navegador)
- **Contexto:** el efecto que crea el mapa y la simulación de un mundo tenía `t` (y después `i18n`) de `useTranslation` en sus dependencias, para un mensaje de error.
- **Qué pasó:** al tocar "en" en una ficha se veía "Generating the world…": cambiar de idioma regeneraba el mundo y perdía la corrida. Sacar `t` no alcanzó: react-i18next 17 devuelve otro objeto `i18n` cuando cambia el idioma.
- **Causa raíz:** dependencias de un efecto caro que no son estables entre idiomas.
- **Regla:** los efectos con montaje caro (mundo, Workers, renderer) no dependen de `t` ni de `i18n` de `useTranslation`; si necesitan traducir, usan la instancia de la app (`ui/i18n.ts`). El E2E de la UI verifica que cambiar de idioma no regenera el mundo.
- **Cómo detectarlo antes:** un efecto con limpieza costosa que lista `t` o `i18n` entre sus dependencias.
- **Promovido a CLAUDE.md:** no.

### L-025 · El worktree de una sesión paralela cae dentro del `prettier --check .` de la principal
- **Fecha / fase:** 2026-10-21 · P2
- **Origen:** observación propia (P2.1)
- **Contexto:** la sesión paralela de la paleta política trabaja en un worktree en `.claude/worktrees/…`, adentro de la carpeta del repo.
- **Qué pasó:** `pnpm check` de la sesión principal falló en `format:check` por un archivo del worktree (`docs/phases/P01/health-baseline.json` de la otra rama), que no tiene nada que ver con lo que se commiteaba.
- **Causa raíz:** `prettier --check .` recorre todo el árbol, y los patrones anclados de `.prettierignore` (`docs/phases/**/…`) no cubren la copia del worktree.
- **Regla:** `.claude/` va en `.prettierignore` y `.claude/worktrees/` en `.gitignore`; cualquier chequeo nuevo que recorra `.` excluye `.claude/`.
- **Cómo detectarlo antes:** un `pnpm check` que falla por una ruta que empieza con `.claude/worktrees/`.
- **Promovido a CLAUDE.md:** no.

### L-026 · Una paleta optimizada hasta el umbral deja de cumplirlo al pasarla a hex
- **Fecha / fase:** 2026-10-21 · P2
- **Origen:** observación propia (P2.4)
- **Contexto:** un optimizador buscaba K colores con ΔE2000 ≥ 10 (o 12) en visión normal y con las 3 simulaciones de daltonismo.
- **Qué pasó:** el optimizador informaba 0 o 1 pares en choque y la matriz calculada desde los hex daba entre 5 y 9 (y 25–31 con el umbral en 12).
- **Causa raíz:** el optimizador deja muchos pares clavados en el umbral, y medía colores sin cuantizar; al redondear a 8 bits por canal, varios caen por debajo.
- **Regla:** los colores se optimizan y se validan sobre el **hex final**, con margen sobre el umbral; la matriz de choques versionada se recalcula en un test.
- **Cómo detectarlo antes:** el mínimo informado es exactamente el umbral.
- **Promovido a CLAUDE.md:** no.

### L-027 · Importar una constante arrastra su módulo entero al chunk inicial
- **Fecha / fase:** 2026-10-21 · P2
- **Origen:** observación propia (P2.4)
- **Contexto:** `map/colors.ts` usaba `NO_SLOT`, definida en el módulo del algoritmo de coloreo.
- **Qué pasó:** el chunk de "Crear" pasó de 298 a 305 kB: el algoritmo completo viajaba en la primera carga, aunque solo se usa con el mundo abierto.
- **Causa raíz:** `map/params.ts` (pantalla de entrada) importa `colors.ts`, y el empaquetador reparte módulos enteros entre chunks, no partes de un módulo.
- **Regla:** las constantes que usa la pantalla de entrada viven en un módulo mínimo propio; después de sumar un import en `apps/web` se compara el tamaño de `index-*.js` con el anterior.
- **Cómo detectarlo antes:** buscar en `dist/assets/index-*.js` un texto propio del módulo pesado.
- **Promovido a CLAUDE.md:** no.

### L-028 · Una paleta se valida como se ve, no como se escribe
- **Fecha / fase:** 2026-12-27 · P2
- **Origen:** observación propia (P2.4)
- **Contexto:** la paleta política se elegía y validaba con sus colores puros, pero el mapa los pinta traslúcidos sobre la tierra.
- **Qué pasó:** la paleta de las maquetas de la dirección C tenía pares con ΔE00 1,1 (indistinguibles con daltonismo) y la provisoria bajaba de 10,6 a 5,1 al mezclarla.
- **Causa raíz:** la opacidad acerca todos los colores entre sí, y eso no estaba en la medición.
- **Regla:** el contraste y la distinguibilidad se miden sobre el resultado compuesto (color + opacidad + fondo, en luz lineal como el shader), en las 4 visiones y sobre el hex final.
- **Cómo detectarlo antes:** un token de color que se usa siempre con una opacidad y cuyo test no la menciona.
- **Promovido a CLAUDE.md:** no.

### L-029 · Varios Vitest a la vez chocan borrando su caché compartida
- **Fecha / fase:** 2026-12-27 · P2
- **Origen:** observación propia (P2.4)
- **Contexto:** `pnpm check` con el build de la web en paralelo.
- **Qué pasó:** un paquete sin tests rotos falló con `Startup Error … ENOTEMPTY … node_modules/.vitest-cache`, y Turborepo canceló los otros 12.
- **Causa raíz:** los 13 procesos comparten la carpeta de caché de la raíz y, si está vieja (por ejemplo, después de cambiar `pnpm-lock.yaml`: volvió a pasar el 2026-12-28), todos intentan borrarla al arrancar.
- **Regla:** ante `ENOTEMPTY` sobre `.vitest-cache`, se repite `pnpm check` (la carpeta ya quedó recreada); cualquier otro fallo se investiga, no se reintenta (L-017).
- **Arreglo (2026-12-28, tercera vez):** `pnpm test` borra la carpeta antes de lanzar las suites (`scripts/clean-test-cache.mjs`). Si vuelve a aparecer, la causa es otra.
- **Cómo detectarlo antes:** `Startup Error` en vez de `FAIL`, y "0 successful".
- **Promovido a CLAUDE.md:** no.

### L-030 · El CI se rompe y se apaga solo si nadie mira el repo
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (retomar P2 después de dos meses)
- **Contexto:** se subieron commits a `phase/p02-diseno` y el PR mostraba "sin fallos".
- **Qué pasó:** el CI no había corrido. GitHub desactiva los workflows con `schedule` a los 60 días sin actividad, y el job nocturno venía fallando antes: `ubuntu-latest` pasó a 26.04 y el WebKit de Playwright 1.64.1 no arranca ahí.
- **Causa raíz:** una imagen flotante en el CI, y leer "0 fallos" como "pasó".
- **Regla:** los jobs fijan la versión de la imagen (`ubuntu-24.04`). Después de cada push se confirma que hay una corrida **para ese commit** (`gh run list --branch`), no solo que no hay fallos. Al retomar tras una pausa larga: `gh workflow list --all`.
- **Cómo detectarlo antes:** el PR muestra menos chequeos que de costumbre.
- **Promovido a CLAUDE.md:** no.

### L-031 · Una librería de componentes se mide antes de usarla en todo
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (P2.5, compuerta de D60)
- **Contexto:** los primitivos se escribieron todos sobre Base UI y el peso se midió al final.
- **Qué pasó:** radios, deslizador y campo de texto sumaban unos 65 kB a "Crear" y la dejaban por encima del límite de 340 kB. Hubo que rehacerlos con controles nativos (D73).
- **Causa raíz:** se eligió la librería para los patrones difíciles y se usó también en los fáciles.
- **Regla:** primero el control nativo; la librería, solo donde el navegador no alcanza. El peso por componente se mide con el primero, no con el último.
- **Cómo detectarlo antes:** un control que existe en HTML importa una librería.
- **Promovido a CLAUDE.md:** no.

### L-032 · axe en verde no quiere decir que se vea bien ni que se use bien
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (P2.9)
- **Contexto:** la galería pasaba con 0 violaciones.
- **Qué pasó:** al mirarla había un botón encima de un atajo, separadores sueltos al principio del renglón, un eje con "0 d.C." y batallas en rojo contra la regla del acento. Además, un solo Escape cerraba el diálogo y también la ficha de atrás.
- **Causa raíz:** axe revisa el DOM; ni la composición ni la secuencia de teclas.
- **Regla:** cada componente se mira en captura (cerrado, abierto y a 1280, 1440 y 2560) y cada capa que se cierra con Escape tiene un test que verifica que la de atrás sigue abierta. Un atajo global escucha en captura y no actúa si hay un diálogo.
- **Cómo detectarlo antes:** "0 violaciones" como único argumento de que algo está listo.
- **Promovido a CLAUDE.md:** no.

### L-033 · Un módulo no se parte entre archivos: lo pesado va en el suyo
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (P2.11)
- **Contexto:** "Crear" usa controles nativos (D73) justamente para no bajar Base UI.
- **Qué pasó:** igual la bajaba: `Button.tsx` exportaba también `IconButton`, que trae el tooltip.
- **Causa raíz:** el empaquetador reparte módulos enteros entre los archivos finales; un `import` pesado arrastra a todos los que usan cualquier cosa de ese módulo.
- **Regla:** en `packages/ui`, un componente que trae una librería va en su propio archivo (`IconButton`, `Toast`, `LiveShell`). El peso se mide con lo que la página baja en el navegador, no con el tamaño de un solo archivo.
- **Cómo detectarlo antes:** sumar los `.js` que pide la página al cargar.
- **Promovido a CLAUDE.md:** no.

### L-034 · Una medición de "antes" vale solo si se tomó en las mismas condiciones
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (P2.11)
- **Contexto:** comparar la vista en vivo antes y después de re-vestirla.
- **Qué pasó:** la corrida parecía 34% más rápida. El motor no había cambiado: la primera medición se había hecho con la máquina cargada. Repetida al lado, la diferencia real era +1,2%.
- **Regla:** se guarda el **build** de antes, no solo sus números, y se miden los dos seguidos y sin nada más corriendo.
- **Cómo detectarlo antes:** cambia algo que la tarea no tocó (acá, el tiempo de worldgen).
- **Promovido a CLAUDE.md:** no.

### L-035 · Antes de cerrar una pantalla: zoom al 200 %, sin mouse y leyendo cada dato
- **Fecha / fase:** 2026-12-28 · P2
- **Origen:** observación propia (auditoría de P2.12)
- **Contexto:** la app re-vestida tenía axe en 0, el E2E en verde y dos checkpoints aprobados.
- **Qué pasó:** con el zoom del navegador al 200 % se cortaban el inspector, los gráficos y "Importar"; no se podía acercar el mapa con teclado; una ficha decía "Muerte: vive" y un rey figuraba como heredero de su propio estado.
- **Causa raíz:** las capturas se revisaron solo a 1280, 1440 y 2560 px y mirando el aspecto. axe no prueba el zoom, ni si falta un atajo, ni si el dato tiene sentido.
- **Regla:** cada pantalla nueva se prueba a 640 × 400 px (1280 × 800 al 200 %), se recorre sin mouse y se lee fila por fila preguntando "¿esto puede ser cierto?".
- **Cómo detectarlo antes:** `fitsAt200` en el E2E, que ahora corre en crear, vivo, resumen y ficha.
- **Promovido a CLAUDE.md:** no (está en la checklist de `design-system.md` §10).

### L-036 · Mirar la app, no solo las métricas del worldgen
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (medición en Chrome para el ADR-009)
- **Contexto:** `ws geo` daba bien en los 30 mundos y `ws health` no tenía fallos.
- **Qué pasó:** la captura de la app mostraba el año 1500 d.C. en "Prehistoria": en ese mundo nadie inventó la agricultura. Además el mapa abría sobre el océano.
- **Causa raíz:** `ws health` muestra medianas; un mundo sin historia se pierde entre 12. La espera media de la invención dependía de la tierra cultivable, que cambió con el relieve.
- **Regla:** cada cambio del planeta se prueba también con la historia completa, y se miran los casos extremos ("nunca pasó"), no solo la mediana.
- **Cómo detectarlo antes:** la columna "nunca" de los hitos en `ws health`.
- **Promovido a CLAUDE.md:** no.

### L-037 · Un test nuevo que pasa a la primera no prueba nada hasta romper el código
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (tests de erosión e hidrología)
- **Contexto:** 12 tests nuevos en verde al primer intento.
- **Qué pasó:** de 10 errores puestos a propósito, 4 no los notaba nadie. El terreno de prueba era demasiado suave (nada para cavar bajo el lago) y con tanta lluvia que toda celda era río.
- **Regla:** al agregar tests de una fórmula, romper cada línea importante y ver que alguno falle (amplía L-004). El terreno sintético tiene que tener el caso que se quiere probar: pendiente fuerte, meseta pareja, ladera junto al río.
- **Cómo detectarlo antes:** el mismo control, como paso fijo.
- **Promovido a CLAUDE.md:** no.

### L-038 · Un test que espera un evento en una ventana corta mide la suerte de la semilla
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (`p1.test.ts`)
- **Contexto:** el test corría 60 años con el guard de contratos y pedía ver muertes, conquistas y ciudades que crecen.
- **Qué pasó:** cada cambio del planeta lo rompía por un evento distinto, sin que hubiera ningún error. Alargar la ventana a 150 años no alcanzó y lo volvió lento.
- **Regla:** separar lo caro (guard, pocos años) de lo estadístico (sin guard, mil años).
- **Cómo detectarlo antes:** el test falla al cambiar la semilla.
- **Promovido a CLAUDE.md:** no.

### L-039 · Un ajuste automático tapa los errores del modelo
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (ajuste del clima contra la lluvia de la Tierra)
- **Contexto:** 40 parámetros del clima buscados por un programa que minimiza la diferencia con la lluvia medida.
- **Qué pasó:** el cálculo de la humedad cortaba antes de terminar, y el ajuste lo compensaba con valores raros (mezcla enorme, aire del mar a mitad de humedad). El error bajaba y el modelo era peor.
- **Causa raíz:** se ajustó sin comprobar antes que el resultado no dependiera de la cantidad de vueltas del cálculo.
- **Regla:** antes de ajustar, duplicar las vueltas y ver que el resultado casi no cambie. Al ajustar, anclar cada parámetro a su valor físico y mirar los que terminan en el borde de su rango.
- **Cómo detectarlo antes:** el mismo control de vueltas; un parámetro pegado a su límite.
- **Promovido a CLAUDE.md:** no.

### L-040 · Una regla corregida se prueba con casos que no se usaron para corregirla
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (tabla de biomas)
- **Contexto:** tres lugares conocidos daban el bioma equivocado (Berlín, Omaha, Astaná).
- **Qué pasó:** los umbrales nuevos arreglaban los tres y rompían un cuarto que no estaba en la lista: Santiago de Chile pasaba a estepa.
- **Regla:** al mover un umbral para arreglar unos casos, sumar en el mismo cambio casos nuevos a cada lado de la frontera.
- **Cómo detectarlo antes:** la lista de lugares de `tables.test.ts`, ahora con 25.
- **Promovido a CLAUDE.md:** no.

### L-041 · Los centroides de provincia están en celdas, no en km
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** error propio (alcance de las especies)
- **Contexto:** la expansión de cada especie desde su foco tiene un tope en km.
- **Qué pasó:** se midió con `centroidX/Y` como si fueran km. El alcance quedó casi ilimitado y nada falló.
- **Regla:** multiplicar por `cellKm` y dar la vuelta con `width`. Un tope de distancia lleva un test en el que algo queda del otro lado.
- **Cómo detectarlo antes:** el test "desde un foco nadie llega más lejos que su alcance".
- **Promovido a CLAUDE.md:** no.

### L-042 · Dos versiones del motor se comparan en semillas nuevas, no en las de siempre
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** observación propia (salud histórica del motor 0.5.0)
- **Contexto:** la población mediana en el 1 d.C. bajó 38 % en las 12 semillas habituales, con solo 5 % menos de tierra cultivable.
- **Qué pasó:** en tres semillas se perdió un invento único y un continente quedó sin agricultura. En 12 semillas nuevas la baja fue de 14 %: real, pero menos de la mitad.
- **Regla:** antes de sacar una conclusión, repetir las dos versiones en semillas que no se miraron, con una semilla de control que dé el mismo hash que el informe viejo.
- **Cómo detectarlo antes:** mirar la tabla por semilla y no solo la mediana.
- **Promovido a CLAUDE.md:** no.

### L-043 · Romper el código a propósito no prueba nada si los tests ya fallaban
- **Fecha / fase:** 2026-12-30 · P3
- **Origen:** error propio (mutaciones de P3.7 y P3.8)
- **Contexto:** 14 roturas a propósito, corridas de a tres, daban todas "detectada".
- **Qué pasó:** tres tests pasaban los 5 s por la carga y fallaban siempre. Corridas bien, 12 de 37 roturas no las detectaba nadie. Repite L-017: a los archivos nuevos les faltaba el límite holgado.
- **Regla:** cada tanda incluye una corrida sin romper nada, con la misma carga, y tiene que pasar.
- **Cómo detectarlo antes:** el mismo test aparece en todas las roturas, también en las que no lo tocan.
- **Promovido a CLAUDE.md:** no (L-017 ya está).

### L-044 · Una regla geográfica se prueba también en el caso donde la respuesta es obvia
- **Fecha / fase:** 2026-12-31 · P3
- **Origen:** observación propia (P3.10, fronteras por ríos)
- **Contexto:** en mundos reales los ríos grandes eran frontera en el 35 % de su curso, contra 15 % de base. Parecía suficiente.
- **Qué pasó:** en una llanura dibujada a mano con un solo río, la frontera lo seguía apenas en el 42 %: el costo de cruzarlo era menor que medio radio de provincia. Con 400 km en vez de 150, pasó a ≈ 60 % en los mundos reales, sin empeorar los tamaños.
- **Regla:** cada regla del worldgen lleva un caso dibujado a mano donde cualquiera sabe qué tiene que salir, además de la medida en mundos reales.
- **Cómo detectarlo antes:** la medida se compara solo contra la base y nunca contra lo que se espera.
- **Promovido a CLAUDE.md:** no.

### L-045 · Antes de concluir que algo tarda, mirar qué más está corriendo
- **Fecha / fase:** 2026-12-31 · P3
- **Origen:** observación propia (tiempos de P3.10)
- **Contexto:** el mismo mundo mediano tardaba entre 10,8 y 37 s en la misma corrida de `ws geo`.
- **Qué pasó:** había procesos ajenos usando el procesador. Un bench salió fuera de presupuesto (12,2 s) por eso y casi lleva a optimizar lo que no hacía falta.
- **Regla:** mirar `uptime` antes de medir; los tiempos de `ws geo` son orientativos y el que decide es `ws bench`, solo y con la máquina libre.
- **Cómo detectarlo antes:** todas las etapas suben a la vez, también las que no cambiaron.
- **Promovido a CLAUDE.md:** no (complementa L-034).

### L-046 · Una medida que da bien no reemplaza mirar el mapa
- **Fecha / fase:** 2026-12-31 · P3
- **Origen:** observación propia (provincias inundables)
- **Contexto:** la cantidad y el tamaño de las provincias inundables daban razonables en los cuatro mundos medidos.
- **Qué pasó:** al dibujarlas eran tiras de cientos de km pegadas a cada costa. El área estaba bien; la forma, no, y ninguna medida la miraba.
- **Regla:** todo reparto nuevo del territorio se dibuja y se mira en dos mundos antes de seguir, y lo que se ve mal se vuelve un test de forma.
- **Cómo detectarlo antes:** comparar el largo de la frontera con el área.
- **Promovido a CLAUDE.md:** no.

### L-047 · Un test que acepta dos errores no prueba ninguno
- **Fecha / fase:** 2026-12-31 · P3
- **Origen:** error propio (invariante I17, visto con roturas a propósito)
- **Contexto:** el test de "ningún asentamiento bajo el mar" aceptaba que fallara I17 **o** I3, porque el caso armado rompía las dos.
- **Qué pasó:** con I17 apagada seguía pasando. Lo mostró una de las 37 roturas; otras cinco tampoco las detectaba nadie.
- **Regla:** el caso de un invariante rompe solo ese invariante, y el test pide su nombre exacto.
- **Cómo detectarlo antes:** un `|` en el mensaje esperado.
- **Promovido a CLAUDE.md:** no.

### L-048 · El reloj de pared también cuenta el reposo de la computadora
- **Fecha / fase:** 2026-12-31 · P3
- **Origen:** observación propia (tiempos de P3.9)
- **Contexto:** un test de 7 s tardó 276 y falló por tiempo justo después de cambiar el ruido y el montículo. Parecía un lazo infinito.
- **Qué pasó:** la Mac entraba en reposo en medio del comando. El código viejo y el nuevo, a la vez: 243 s de reloj y 5 de procesador los dos.
- **Regla:** ante un tiempo absurdo, comparar reloj con tiempo de procesador (`process.cpuUsage`) y correr la versión anterior al lado antes de buscar el error en el cambio. Un bench cortado por un reposo se repite.
- **Cómo detectarlo antes:** `pmset -g log | grep -E "Sleep|Wake"`.
- **Promovido a CLAUDE.md:** no (complementa L-045).

### L-049 · El reposo se evita comando por comando
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (continúa L-048)
- **Contexto:** con la Mac enchufada y sin nadie usándola, el reposo cortaba tests y mediciones cada pocos segundos.
- **Qué pasó:** una medición que no terminaba en 120 s tardó 30 con `caffeinate -is` adelante. Solo evita el reposo mientras dura ese comando y no cambia ninguna configuración.
- **Regla:** tests, benchs, `ws geo` y `ws health` se corren con `caffeinate -is` en la Mac.
- **Cómo detectarlo antes:** el mismo comando tarda muy distinto en dos corridas seguidas.
- **Promovido a CLAUDE.md:** no.

### L-050 · Un parámetro con varios efectos necesita un test por efecto
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (edad del mundo, vista con roturas a propósito)
- **Contexto:** la edad baja la tierra alta, lo que suben las montañas y lo que cavan los ríos. El test pedía "un mundo viejo es más bajo".
- **Qué pasó:** se podía apagar uno de los tres y el test seguía pasando, porque los otros dos empujan para el mismo lado. Al medirlos por separado apareció otra cosa: en los mundos con el tipo de mapa de siempre, el ajuste de alturas está al tope y ese efecto no cambia nada.
- **Regla:** antes de escribir el test, medir el mundo sin cada efecto, y elegir el caso y el umbral donde la diferencia se ve.
- **Cómo detectarlo antes:** varios modificadores con la misma fuente y un solo `expect`.
- **Promovido a CLAUDE.md:** no.

### L-051 · Una maqueta aprobada no dice cuánto cuesta dibujarla
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (génesis, al cablearla)
- **Contexto:** en la maqueta los cuadros de la génesis ya venían hechos.
- **Qué pasó:** en la app, dos cuadros tardaban entre 0,6 y 1,1 s a doble densidad, y copiar los datos le sumaba casi medio segundo al motor. Se vio recién con todo cableado, y hubo que reescribir el pintor.
- **Regla:** medir el dibujo a 2× y con el motor corriendo apenas se cablea la primera capa. Calcular solo lo que ese cuadro muestra.
- **Cómo detectarlo antes:** una maqueta con datos o imágenes preparados de antemano.
- **Promovido a CLAUDE.md:** no.

### L-052 · Lo que tarda puede no ser el código que se escribió
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (rótulos del mapa)
- **Contexto:** con los rótulos puestos, el mapa daba 19 tirones en 15 s.
- **Qué pasó:** el cálculo de dónde va cada nombre parecía el culpable, pero con cronómetro tardaba 0,1 ms. Lo caro era que la placa de video trazara las letras con halo, a doble densidad, en cada cuadro.
- **Regla:** antes de optimizar, medir con y sin la capa nueva, y después cada parte. Texto en un canvas 2D a pantalla completa: trazarlo una vez como imagen y mover la imagen.
- **Cómo detectarlo antes:** tirones con poco tiempo de CPU por cuadro.
- **Promovido a CLAUDE.md:** no.

### L-053 · Una verificación puede estar mirando otra cosa
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (dos veces el mismo día)
- **Contexto:** las roturas a propósito y las E2E de P3.13.
- **Qué pasó:** las roturas daban todas "detectada" porque la base ya estaba en rojo; con la base en verde, cuatro se escapaban. Y la galería, corrida a la vez que la web, probó el sitio de la web: compartían el puerto 4178 y Playwright reutiliza el servidor que encuentra.
- **Regla:** el guion de roturas exige la base en verde y que la rotura se haya aplicado. Cada suite con servidor lleva su propio puerto.
- **Cómo detectarlo antes:** un resultado perfecto, o todo en rojo, a la primera.
- **Promovido a CLAUDE.md:** no.

### L-054 · Antes de mover una perilla, comparar el dato de entrada con la Tierra
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** observación propia (recalibración de la población)
- **Contexto:** el relieve y los suelos nuevos bajaron la población a menos de la mitad. En D83 se compensó subiendo la probabilidad de inventar la agricultura.
- **Qué pasó:** la causa era otra. La tabla de biomas le daba a la Tierra 15 % de tierra cultivable, cuando la FAO estima casi el doble. Con ese dato corregido, la población volvió sola al nivel de P2 y la perilla de D83 pudo bajar.
- **Regla:** cuando un resultado se corre, primero se comparan con la Tierra los datos que lo alimentan, y recién después se tocan los parámetros.
- **Cómo detectarlo antes:** `ws earth` informa la tierra cultivable y tiene un test.
- **Promovido a CLAUDE.md:** no.

### L-055 · `ws` no avisa si un parámetro no existe
- **Fecha / fase:** 2027-01-01 · P3
- **Origen:** fricción de proceso
- **Contexto:** `pnpm ws health --help`, para ver las opciones.
- **Qué pasó:** el comando ignoró `--help` y arrancó una corrida completa con los valores por defecto.
- **Regla:** las opciones se ven con `pnpm ws`, sin nada más. Un parámetro mal escrito se ignora en silencio: revisar en el encabezado del reporte que la corrida sea la pedida.
- **Cómo detectarlo antes:** el comando tarda cuando tendría que contestar al instante.
- **Promovido a CLAUDE.md:** no.

---

## Herencia del proyecto anterior (`human-history-simulator`)

Lecciones de diseño del primer intento (TS, grilla hex, 34 sistemas, 147 commits en una semana).
Rigen desde P0.

### Errores que no se repiten
| # | Error | Regla |
|---|---|---|
| H-01 | Unidad de simulación = un grupo por tile (sin mezcla de cultura/religión; conversión binaria; ciudades con doble conteo) | Provincias con pops mixtos; asimilación y conversión como flujos |
| H-02 | Multiplicadores encadenados (`fuerza = pop·tech·terreno·…·defensa`) y ~10 cachés transitorias acopladas al orden del tick | Escritor único, contratos, buffers de flujo, modificadores con fuente |
| H-03 | Tecnología como un escalar sin techo (2.675) con hitos por umbral | Grafo de innovaciones con prerrequisitos, materiales, entorno y pérdida |
| H-04 | Economía de fachada (sin bienes, precios ni moneda) | Bienes, mercados, rutas y moneda reales (P6) |
| H-05 | Gobierno como etiqueta recalculada cada turno | Régimen como estructura persistente con transiciones por eventos (P7) |
| H-06 | Decisiones solo de guerra/paz; alianzas por tirada | IA de agenda con objetivos y diplomacia con memoria (P9) |
| H-07 | Guerra como dados de frontera (48k "conquistas" por corrida) | Ejércitos, batallas, sitios, objetivos y tratados (P9) |
| H-08 | 97k eventos sin jerarquía; 20k "colapsos" | Significancia al emitir; episodios jerárquicos; umbrales de emisión |
| H-09 | Cultura de 2 escalares; pueblos asignados por grilla cuadrada | Cultura emergente del entorno; idiomas con familias |
| H-10 | Estado fuera del snapshot y del hash (relaciones, guerras, tesoro…) | Estado 100% serializable y hasheado |
| H-11 | Números sin unidades (879M habitantes en 399 grupos) | Unidades físicas y calibración contra curvas reales |
| H-12 | 9 versiones apiladas con campos opcionales; 24 recalibraciones del golden | Modelo de dominio diseñado en P0; RNG por streams; la salud estadística calibra, el golden solo detecta regresiones |
| H-13 | Mapa con biomas en franjas, ríos que no forman cuencas, cordilleras de una línea, serrucho hex, canvas 2D | Worldgen físico (P3) y render GPU (P1/P12) |
| H-14 | El frontend quedaba atrás del motor (una fase entera para "mostrar lo nuevo") | Cada fase entrega su capa de mapa, sus fichas y sus gráficos |

### Ideas que sí se llevan (conceptos)
- Determinismo con seed; motor headless.
- "El motor decide qué pasa, el LLM cómo se cuenta", con fallback offline y anclado en hechos.
- Ranking de relevancia por categoría y era.
- La guerra no favorecida: casus belli, reputación, agotamiento, coaliciones contra el hegemón.
- Conocimiento que se pierde; ciclo auge → colapso → edad oscura → renacimiento.
- Ciudades que sobreviven a sus estados y dejan ruinas.
- Deslealtad de conquistados por etnia y fe; conversión por conquista; sitios sagrados como agravio; cismas con linaje.
- Pueblo ≠ cultura; clima en períodos; reloj con prehistoria larga.
- Dirección del worldgen físico (placas, orografía, Hadley, caudal, lapse rate).
- Tests de salud histórica multi-seed.
