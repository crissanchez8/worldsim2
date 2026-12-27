# Paleta política · P2.4 (D63 / D02-f A)

> Sesión paralela de P2, rama `claude/p02-paleta-politica-504a22` (cortada de `phase/p02-diseno`).
> Estado: algoritmo, integración en la web y chequeo en `ws health` listos; **la paleta es
> PROVISORIA** y la reemplazan los tokens del DS después del checkpoint 1.

> **Paleta final (2026-12-27, D72): K = 12**, en `packages/ui/src/tokens/political.ts`. La sección
> "Paleta PROVISORIA: K = 14" y las tablas de los 30 mundos de abajo son de la provisoria; los
> resultados con la final están en "Verificación con la paleta final", al final.

## Qué resuelve
El relleno político salía de `colorFromSeed(id)`: dos reinos vecinos podían quedar casi iguales.
Ahora cada polity tiene un **slot** (un color de una paleta de K) elegido por coloreo de grafo:
nunca comparte color (ni uno "parecido") con una vecina, y lo conserva todo lo posible.

Es una **vista derivada** (D02-f A): función pura de los dueños de provincia por año. No toca el
motor, el hash por año, el golden ni el `.wsim`. La misma función la usan la web y `ws health`.

## Dónde está
| Pieza | Archivo |
|---|---|
| Algoritmo (sin React ni motor) | `packages/ui/src/political/coloring.ts` (`@ws/ui/political`) |
| Matriz de choques (dato) | `packages/ui/src/political/clash.ts` |
| Armado de la matriz con culori (solo tests y desarrollo, no se exporta) | `packages/ui/src/political/clash-build.ts` |
| Paleta PROVISORIA | `packages/ui/src/political/palette.ts` |
| Unión con el espejo de la historia | `apps/web/src/map/political.ts` (`PoliticalTrack`) |
| Slot → color del relleno | `apps/web/src/map/colors.ts` (`politicalColors`) |
| Semillas desde el Worker | `apps/web/src/worker/sim-engine.ts` (`seeds` en `ready` y en cada `batch`) |
| Chequeo de los 30 mundos | `tools/cli/src/health/palette.ts` |

## Algoritmo
**Entradas:** el grafo de provincias en CSR (solo cuentan las aristas de **tierra**: los estrechos
cruzan agua y en el mapa no se tocan), K y la matriz de choques K×K (dato), la semilla de cada
polity (`Polity.colorSeed`) y, año por año, los cambios de dueño (la sección de dueños del delta
visual, o el array completo).

**Estado incremental (`PoliticalColoring`):**
- dueño actual por provincia y provincias por polity;
- **adyacencia entre polities con contadores:** para cada par, cuántas aristas de tierra comparten.
  Un cambio de dueño de la provincia p resta las aristas de p con su dueño viejo y suma con el
  nuevo (O(grado de p)); no se recalcula nada;
- los pares que pasaron de 0 a 1 arista en el año: los únicos que pueden chocar;
- el **registro de cambios de slot** de cada polity: pares (k, slot), con k = años completados
  (como `History`).

**Reglas, en este orden y al final de cada año:**
1. **Vida y muerte con los dueños del final del año** (no con el orden de los cambios): muere la
   que quedó sin provincias; nace la que tiene provincias y no tenía slot. Así el resultado no
   depende del orden de los cambios dentro del año (lo prueba una propiedad).
2. **Nacimientos, por id ascendente:** slot preferido = `colorSeed mod K`; si choca con algún
   vecino, el primero libre en **orden cíclico desde el preferido** (preferido, +1, … mod K). Se
   adapta la que nace aunque sea más grande que su vecina. Una polity que vuelve a tener
   provincias prefiere el slot que tenía.
3. **Choques nuevos por expansión, por par (a, b) ascendente:** cambia la polity con **menos
   provincias**; empate: la de **id mayor** (la más joven). Va al primer slot libre desde su
   preferido (vuelve a "su" color si está libre).
4. **Sin slot libre (fallback):** para cada slot posible (en orden cíclico desde el preferido)
   prueba recolorear a los vecinos que chocan con él, de más chico a más grande, cada uno a su
   primer libre. Se queda con el slot que obliga a cambiar menos provincias en total (empate:
   menos vecinos; después, el orden). Si ninguno funciona, toma el slot con menos vecinos en choque
   y el choque queda **pendiente**: se reintenta el año siguiente y se cuenta (`unresolved`).

"Libre" = sin choque, según la matriz, con el slot de ningún vecino activo. Todo es aritmética
entera y orden fijo (ids ascendentes, sin depender del orden de iteración de los `Map`): da lo
mismo en cualquier navegador.

**Consultas:** `slotAt(polity, k)` (búsqueda binaria en el registro) y `provinceSlots(dueños, k)`.
Rebobinar **consulta el registro**: no hay estado que deshacer, así que da exactamente lo mismo que
la reproducción hacia adelante. `fingerprint()` = FNV-1a de 32 bits del registro completo: dos
coloreos con la misma huella mostraron lo mismo en todos los años.

## De dónde sale `colorSeed` en la web
`colorSeed` está en el estado, en el Worker. El registro de entidades viaja con demora (como mucho
cada `LIVE.registryMs`), así que no sirve: una polity puede aparecer en los dueños de un lote antes
que su registro. El Worker manda los pares `(id, colorSeed)` **nuevos con cada lote** (y todos en
`ready`), y la sesión los agrega **antes** de colorear el lote. Es protocolo de la web: el `.wsim`
no cambia (al cargar un archivo, `ready` trae las semillas del estado final). Una historia de
**otra versión del motor** no trae estado: ahí la semilla es el id de la polity (`missingSeeds`
lo cuenta).

## Paleta PROVISORIA: K = 14
| Slot | Color | L (OKLCH) | C | h |
|---|---|---|---|---|
| 0 | `#d1ac01` | 0,76 | 0,155 | 93 |
| 1 | `#ecdb53` | 0,88 | 0,154 | 102 |
| 2 | `#cbe29c` | 0,88 | 0,095 | 123 |
| 3 | `#8ca350` | 0,68 | 0,113 | 122 |
| 4 | `#62c4a2` | 0,75 | 0,106 | 168 |
| 5 | `#5ef5d1` | 0,88 | 0,138 | 174 |
| 6 | `#61949c` | 0,63 | 0,056 | 208 |
| 7 | `#94a9ff` | 0,75 | 0,126 | 273 |
| 8 | `#badbff` | 0,88 | 0,061 | 251 |
| 9 | `#b96ecf` | 0,66 | 0,159 | 318 |
| 10 | `#b1a5c8` | 0,74 | 0,051 | 301 |
| 11 | `#ffb9c4` | 0,85 | 0,082 | 9 |
| 12 | `#d26264` | 0,63 | 0,142 | 21 |
| 13 | `#ff7f88` | 0,74 | 0,156 | 17 |

- **Umbral de choque: ΔE00 < 10** (CIEDE2000, adimensional; ~1 = apenas perceptible) en la visión
  normal **o** en alguna de las 3 dicromacias simuladas (Machado et al. 2009, severidad 1, vía
  culori). El 10 es una **elección provisoria**, no una norma: es varias veces la diferencia apenas
  perceptible y todavía deja armar 14 colores sin choques. En el mapa se queda corto para algunos
  pares (ver "Cómo se ve"): el valor final lo fija el DS.
- Con ese umbral la paleta **no tiene pares en choque** fuera de la diagonal: el par más parecido
  queda en 11,2 en visión normal (12–13) y en 10,6 en protanopia (6–13), deuteranopia (0–1) y
  tritanopia (12–13).
- **Por qué K = 14.** Con matriz identidad, dos reinos que se encuentran chocan con probabilidad
  1/K; cada par extra en choque la sube a ≈ (1 + 2·pares/K)/K. Conviene el K más alto **con la
  matriz más vacía**. Experimento (no versionado) con la misma simulación y varias paletas:

  | Paleta | Pares en choque | Nunca cambian | Notas |
  |---|---|---|---|
  | K = 12, ΔE ≥ 10 | 0 | 91,1 % (16 mundos) | |
  | K = 14, ΔE ≥ 10 (la elegida) | 0 | 92,6 % (16 mundos) | máx. 3 cambios por polity |
  | K = 14, ΔE ≥ 10 (otra) | 5 | 89,6 % (8 mundos) | |
  | K = 16, ΔE ≥ 10 | 9 | 86,9 % (8 mundos) | |
  | K = 12, ΔE ≥ 12 | 7 | 82,5 % (8 mundos) | |
  | K = 16, ΔE ≥ 12 | 31 | 76,2 % (8 mundos) | 15 fallbacks |
  | K = 14, ΔE ≥ 12 | 25 | 68,7 % (8 mundos) | **choques sin resolver**: el fallback de un nivel no alcanza con una matriz densa |

  K = 16 no queda descartado: una búsqueda libre llegó a 0 pares, pero con el mínimo clavado en el
  umbral, sin cuantizar a hex y con los tonos amontonados en amarillos y verdes; con los tonos
  repartidos y margen, el mejor intento quedó en 1 par. No se probó más. El grado máximo de una polity en los mundos medianos fue 12 < 14.
- **Cómo se armó:** espiral de tonos en OKLCH con 3 luminosidades (0,60 / 0,72 / 0,84) y croma
  0,14, y después un recocido que mueve poco cada color (L 0,52–0,88, C 0,05–0,16, el tono anclado)
  hasta que ningún par baja del umbral **medido sobre el hex ya cuantizado y con 0,6 de margen**
  (ver L-026).

## Cómo se ve
![Mapa político en el 1500 d.C., mundo mediano seed 1, paleta provisoria](img/paleta-mapa-1500.png)

Mundo mediano, seed 1, 1500 d.C. (Chrome instalado contra el build). Ningún par de vecinas
comparte color, pero se nota un límite de la paleta provisoria: algunos pares que superan el umbral
en color puro (rojo `#d26264` / salmón `#ff7f88`, ΔE00 11,2; amarillo `#d1ac01` / `#ecdb53`)
se leen como "de la misma familia" una vez mezclados con el relieve. Es lo primero a resolver con
los tokens finales (ver el final).

## Resultados de los 30 mundos (`ws health --seeds 30`, mundo mediano)
Reporte completo: [`health-paleta.md`](health-paleta.md); línea base nueva (solo el resumen, con
`summary.palette`): [`health-baseline.json`](health-baseline.json). La de P1 no se tocó.

| Criterio | Resultado | Objetivo |
|---|---|---|
| Pares de polities vecinas por tierra con colores en choque, en todos los años de las 30 seeds | **0** | 0 |
| Polities que nunca cambian de color (las 30 seeds juntas) | **92,6 %** (6753 de 7295) | ≥ 90 % |
| La peor seed | 90,0 % (seed 20) | |
| Polities por cantidad de cambios: 0 / 1 / 2 / 3+ | 6753 / 502 / 36 / 4 | |
| Cambios totales; máximo de una polity | 586; **3** | |
| Sin slot libre: recoloreos de vecinos (fallback) / sin resolver | **0 / 0** | 0 sin resolver |
| Máximo de polities vecinas de una polity (muestreado cada 100 años) | 12 (< K = 14) | |
| Provincias en las que rebobinar dio otro slot que el visto hacia adelante | 0 | 0 |

Las seeds 3 y 11 casi no forman polities (0 y 9): la dispersión de la simulación ya conocida de P1.
**Ojo con la tabla "Métricas clave" del reporte:** la columna "Antes" es la base de P1, de **10**
seeds; las diferencias en población, guerras o urbanización salen de comparar 30 seeds contra 10.
Con las seeds 1–10 las medianas coinciden exactamente (misma versión de estado,
`0.1.3+15186f8…`): la simulación no cambió.

El fallback no hizo falta en ningún mundo real; se ejercita en los tests (estrella sin slot libre,
triángulo con K = 2) y en el experimento de K con matrices densas.

## Costos medidos
| Medición | Dónde | Resultado | Objetivo |
|---|---|---|---|
| Colorear la corrida entera al **cargar un archivo** (13.900 años) | Chrome instalado, build, mundo mediano (seed 1) | **3,3 ms** | milisegundos |
| **Avanzar** en vivo, por lotes | ídem | 12,7 ms en total para 13.900 años (≈ 0,9 µs por año; 10,9 ms en otra corrida) | milisegundos |
| **Rebobinar**: slots + colores de todas las provincias a un año | ídem | **0,024–0,028 ms** | ≤ 1 ms |
| Rebobinar completo (director + espejo + mapa) | ídem | media 0,16–0,20 ms; máx. 0,40–0,50 ms (P1: ≤ 0,5 ms) | ≤ 16 ms (D45) |
| Tareas largas durante la corrida a máx. | ídem | 0 | 0 nuevas |
| Colorear la corrida entera | Node (`ws health`, 7 seeds en paralelo) | mediana 36,6 ms; máx. 80,3 ms (incluye armar los cambios del año desde la columna del estado) | |
| Rebobinar | Node | mediana 0,064 ms; máx. 0,160 ms | ≤ 1 ms |
| Chunk de "Crear" | build | 298,4 kB (96,8 kB gzip), igual que en P1 (ver L-027) | ≤ 340 kB |
| Chunk del mundo (`WorldLayout`, a pedido) | build | +6,6 kB | |

**Determinismo entre entornos:** la huella del coloreo de la seed 1 es `b406748a` en Node
(`ws health`), en Chrome en vivo y en Chrome al cargar el archivo; el E2E compara además la
corrida original con el link y Chromium con Firefox.

Medido con `node apps/web/scripts/measure-live.mjs chrome "<link>" --load --shot <png>`
contra `vite preview` (L-009, L-019).

## Tests y validación
- `packages/ui` (32): 19 unitarios, uno por regla, sobre grafos chicos armados a mano; 4
  propiedades con fast-check (300 corridas: grillas con estrechos al azar, hasta 7 polities y 30
  años): sin choques cuando hay slots de sobra; con K chico y pares extra, choques solo si quedó
  uno sin resolver; rebobinar = hacia adelante; misma entrada → mismos slots y misma huella,
  también por array de dueños y con los cambios del año en otro orden. La paleta contra culori con
  casos canónicos propios (un par que solo colapsa en protanopia, otro en deuteranopia, otro en
  tritanopia; L-004).
- `apps/web`: colores por slot; grilla con historia sintética (sin choques, todo dueño con color,
  la sección de dueños del delta = `applyDelta`, por lotes = de una vez, rebobinar = lo visto, el
  verificador cuenta choques con una paleta en la que todo choca); **punta a punta con un mundo
  chico real** (las semillas llegan una vez y con su lote, vivo = recalculado, 0 choques en 4000
  años, guardar → cargar el `.wsim` = mismos colores); la sesión con un Worker falso (el mapa
  recibe los slots del año mostrado al rebobinar).
- E2E: 0 choques y 0 semillas faltantes en el 1000 d.C.; **la misma huella del coloreo** en la
  corrida original y con el link, y con el link en Firefox. La suite completa pasó en Chromium y
  Firefox (11 verdes, 1 salteado a propósito) sobre 536d94d, antes de mover `NO_SLOT` a su módulo y
  de exigir que la huella no venga vacía. Con el código final se repitió solo en el Chrome
  instalado (5 de 6 verdes): el sexto necesita el Firefox de Playwright, que ya no estaba en la
  máquina. **Falta repetir Firefox**; lo corre el CI del PR.
- `ws health`: 0 choques y rebobinar = adelante con la paleta provisoria; con una paleta en la que
  todo choca, el verificador los cuenta.

**Mutaciones (L-004):** cada una se aplicó a mano y rompió al menos un test.
| Mutación | Tests que fallan |
|---|---|
| cambia la más grande | 3 |
| empate: cambia el id menor | 2 |
| estrechos como tierra | 1 |
| nacer sin mirar vecinos | 3 |
| ignorar la matriz fuera de la diagonal al elegir / al detectar | 2 / 2 |
| `slotAt` sin k | 2 |
| orden desde 0 en vez de desde el preferido | 13 |
| sin fallback | 4 |
| fallback con el primer slot posible | 2 |
| sin reintentar pendientes | 2 |
| morir a mitad de año | 2 |
| volver con el preferido | 1 |
| dos cambios en un año cuentan dos | 1 |
| historia con k − 1 | 3 |
| culori sin simulaciones de daltonismo | 3 |
| web: el lote sin semillas / `ready` sin semillas / semillas después de colorear | 3 / 1 / 3 |
| web: mal la sección de dueños del delta | 10 |
| web: rebobinar con el slot actual / el mapa con los slots de la cabeza | 3 / 1 |
| web: verificador que no cuenta / color del slot equivocado | 1 / 1 |

Dos casos no los detectaba ningún test y se agregaron: "nace la más grande" (la regla de
expansión tapaba la de nacimiento) y "el mapa recibe los slots del año mostrado" (en el mundo chico
real no cambia ningún color en 4000 años: hizo falta una historia sintética).

## Desvíos y precisiones respecto de D63
- **Empate de provincias:** D63 dice "empate por id"; se eligió que cambie la de **id mayor** (la
  más joven): el reino viejo conserva su color.
- **"Orden fijo" = cíclico desde el preferido** (no 0..K−1): reparte mejor los slots.
- **Una polity que vuelve a tener provincias** prefiere el slot que tenía (no `colorSeed mod K`).
- **Vida y muerte se deciden al final del año:** perder la única provincia y ganar otra en el
  mismo año no es morir.
- **Fallback** definido arriba; los choques que ni así se resuelven quedan pendientes y se cuentan
  (en los 30 mundos: 0).
- **Semillas:** `colorSeed` viaja con los lotes del Worker (protocolo de la web, no el `.wsim`).
  Una historia de otra versión del motor usa el id como semilla.
- Ninguno toca el motor, el hash, el golden ni el `.wsim`.

## Lo que queda para los tokens finales (después del checkpoint 1)
- Reemplazar `PROVISIONAL_POLITICAL_PALETTE` por el token del DS con la misma forma
  (`colors`, `thresholdDeltaE2000`, `clashPairs`). El test de la paleta recalcula los pares con
  culori y, si cambiaron, los muestra para pegarlos.
- **Medir la matriz sobre los colores ya mezclados con la tierra**, a la opacidad del relleno
  (`fillNear` 0,28 y `fillFar` 0,78 en `map/config.ts`), no sobre el color puro: de cerca, la
  diferencia efectiva es una fracción del ΔE de la paleta. Puede pedir subir el umbral o la
  opacidad.
- Apuntar a la matriz identidad (o casi): con pares fuera de la diagonal baja el % que nunca cambia
  y, si la matriz es densa, aparecen choques sin resolver (tabla de arriba).
- Si `?look=` cambia la paleta política, pasar **la misma** a `PoliticalTrack` y a
  `politicalColors` (K tiene que coincidir; un slot fuera de la paleta tira error a propósito).
- `lookPoliticalColors` (P2.2, `map/looks.ts`) reasigna los colores por hash: con un look activo dos
  slots distintos pueden caer en el mismo color y **se pierde la garantía**. Al integrar hay que
  pintar por slot (`paletaDelLook[slot]`) con una paleta de al menos K colores.
- Volver a correr `pnpm ws health --seeds 30` con la paleta final (y el E2E).

## Verificación con la paleta final (2026-12-27, D72)
![Atlas en el 1000 d.C. con la paleta final de la dirección C](img/paleta-final-atlas.jpg)

- **Se mide como se ve:** cada color mezclado con la tierra (`#ebe8cf`) al 75% de opacidad, en luz
  lineal. Umbral ΔE00 < 7. Mínimo entre pares: 7,7 (0 en choque).

  | Paleta, mezclada al 75% | ΔE00 mínimo en las 4 visiones |
  |---|---|
  | **Final (K = 12)** | **7,7** |
  | Provisoria (K = 14) | 5,1 |
  | La de las maquetas de P2.2 | 1,1 |

- **30 mundos medianos** (`pnpm ws health --seeds 30`, reporte en `health-paleta.md`):

  | Criterio | Final (K = 12) | Provisoria (K = 14) | Objetivo |
  |---|---|---|---|
  | Vecinas con colores en choque, en todos los años | **0** | 0 | 0 |
  | Nunca cambian de color | **91,0%** | 92,6% | ≥ 90% |
  | Peor seed | 87,1% | 90,0% | |
  | Máximo de cambios de una polity | 4 | 3 | |
  | Sin slot libre / sin resolver | 0 / 0 | 0 / 0 | 0 sin resolver |

  Con 12 colores en lugar de 14 cambian un poco más de polities: es el precio de que los colores se
  distingan de verdad en el mapa.
- **De cerca** el relleno baja al 35% para mostrar el relieve y la diferencia entre colores se
  achica: ahí distinguen la frontera oscura y el halo.
- **Pendiente:** el mapa por defecto sigue siendo el de P1 (relleno al 78% sobre biomas) hasta
  P2.11; la garantía de D72 vale para `?look=suizo`.
