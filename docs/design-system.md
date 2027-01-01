# Design System de worldSim2

> Versión 1.0 (P2.10). **Verlo funcionando:** la galería, `pnpm --filter @ws/gallery dev` o
> `/tools/gallery/` en el preview. **Fuente de verdad de los valores:** `packages/ui/src/tokens/*.ts`;
> este documento explica cuándo usar cada cosa. **De dónde sale:** [`design/research.md`](design/research.md)
> (referencias y anti-referencias) y [`PRODUCT.md`](PRODUCT.md) (para quién es).

## 1. Concepto: Atlas suizo (D68)
worldSim2 es una **obra de consulta**: un atlas escolar suizo con un anuario editorial al lado. El
mapa pone el color; la interfaz es blanca, tipográfica y precisa.

1. **El color es del mapa y de los datos.** La interfaz es neutra pura, sin crema ni gris azulado.
2. **Un solo acento.** El rojo marca lo actual y lo seleccionado. Si algo rojo no es ninguna de las
   dos cosas ni un error, está mal.
3. **Filete en lugar de caja.** Un bloque se abre con un filete fuerte (2 px). No hay tarjetas
   anidadas ni sombras en los paneles.
4. **Los títulos concluyen.** "Mautu es el mayor de los 83 estados", no "Estados".
5. **Sans para lo político, serif cursiva para lo físico,** como en los atlas.

## 2. Cómo se usan los tokens
- **CSS:** `@ws/ui/tokens.css` (custom properties). **Mapa y tests:** `@ws/ui/tokens` (números).
- Se editan en TS y se regeneran con `pnpm --filter @ws/ui tokens`. Un test falla si `tokens.css` no
  está al día.
- Ningún color literal fuera de los tokens (en la app lo vigila `apps/web/src/no-literal-colors.test.ts`).

## 3. Color de la interfaz
| Token | Para qué |
|---|---|
| `surface` · `surfaceSunken` | Fondo y paneles · riel, pozos y filas alternas |
| `surfaceHover` · `surfaceActive` | Bajo el puntero · presionado |
| `rule` · `controlBorder` | Filete que separa (decorativo) · borde que identifica un control |
| `ink` · `inkSecondary` · `inkMuted` | Texto · texto secundario · rótulos y unidades |
| `accent` · `accentSubtle` | Lo actual o seleccionado · fondo de una fila seleccionada |
| `success` · `warning` · `error` · `info` | Mensajes, **siempre con ícono y texto** |

**Contraste.** `CONTRAST_PAIRS` lista todos los pares permitidos (texto ≥ 4,5:1; bordes y foco
≥ 3:1) y cada uno tiene su test. Un par que no está en la lista no se usa: primero se agrega.

| Color | Sobre (contraste) |
|---|---|
| `ink` | `surface` 16,5 · `surfaceSunken` 14,8 · `accentSubtle` 14,4 · `surfaceHover` 13,7 · `surfaceActive` 12,2 |
| `inkSecondary` | `surface` 8,9 · `surfaceSunken` 8,0 · `surfaceHover` 7,4 |
| `inkMuted` | `surface` 6,2 · `surfaceSunken` 5,6 · `accentSubtle` 5,4 · `surfaceHover` 5,1 |
| `onInk` (botón primario) | `ink` 16,5 · `inkHover` 11,2 |
| `accent` | `surface` 5,7 · `surfaceSunken` 5,2 · `accentSubtle` 5,0 |
| `onAccent` | `accent` 5,7 |
| `success` · `warning` | `surface` 6,5 · 6,8; sobre su fondo tenue, 5,7 · 6,1 |
| `error` · `info` | `surface` 7,6 · 7,1; sobre su fondo tenue, 6,7 · 6,2 |
| No textual (≥ 3:1) | `controlBorder` 3,9 en `surface` y 3,5 en `surfaceSunken` · `focus` 16,5 y 14,8 · marca de lo actual en `surfaceHover` 4,8 |

La tabla viva, calculada de los tokens, está en la galería (página "Color").

## 4. Tipografía
| Estilo | Fuente | Tamaño / línea (px) | Uso |
|---|---|---|---|
| `caption` | Schibsted Grotesk | 12 / 16 | Unidades, ejes, notas. Nada por debajo de 12 |
| `body` · `label` | Schibsted Grotesk | 14 / 20 | UI y datos · controles (600) |
| `title` · `heading` · `display` | Schibsted Grotesk 700 | 17 · 24 · 40 | Bloque · entidad en el inspector · ficha |
| `date` | Schibsted Grotesk 700 | 24 / 28 | La fecha de la vista en vivo |
| `reading` | Newsreader | 17 / 26 | Eventos, ficha y crónica, hasta 70 caracteres por línea |

**Cifras:** `tabular` solo en columnas de números puros. En Schibsted también espacia la puntuación
("1000 d . C ."), así que las fechas van con `text`.

## 5. Guía cartográfica
**Relleno político.** 12 colores; el coloreo de grafo (D63) asegura que dos vecinos por tierra nunca
compartan color. Opacidad 75% de lejos (atlas) y 35% de cerca (se ve el relieve). La distinguibilidad
se mide sobre el color ya mezclado con la tierra (D72).

**Modos** (D102; atajo M). Político rellena con el color de cada estado. Terreno, Biomas, Relieve y
Fertilidad muestran el suelo sin relleno; cada uno lleva su leyenda y nombra cordilleras y ríos en vez
de estados y capitales.

**Fronteras y costas.** La política es el tono del propio relleno, oscurecido, con halo blanco de 4 px.
La de provincia es gris y aparece solo de cerca. Ninguna muestra los escalones de la grilla. El agua se
aclara junto a la costa (`MAP.shelf`).

**Símbolos.** Cuadrado negro, la capital; círculos, los asentamientos, del aro chico (aldea) al círculo
con aro (metrópoli); espadas rojas, una batalla de los últimos 12 años, que se apagan con el tiempo.
Los geométricos dicen el nivel por la forma, no solo por el tamaño. De lejos se ven capitales y
ciudades grandes; al acercarse aparecen los demás.

**Relieve y agua.** Tintes por elevación, apagados, con sombra violácea. El agua se oscurece con la
profundidad.

**Rampas de los modos de mapa**
| Rampa | Para qué | Ejemplos |
|---|---|---|
| `quantity` (azul) | Cantidad de gente o cosas | Densidad, urbanización |
| `value` (tierra) | Valor o intensidad | Riqueza, precios, control |
| `diverging` (azul – neutro – óxido) | Por debajo y por encima de una referencia | Crecimiento, estabilidad |
| `BIOME_COLOR` | 14 categorías (D77), ΔE00 ≥ 10 en las 4 visiones | Biomas |

Los tests exigen claridad monótona y pasos vecinos distinguibles en visión normal, protanopia,
deuteranopia y tritanopia.

**Rótulos** (`MAP_LABEL`; en el mapa 3D desde P3.13). Orden de prioridad: estado → mar → capital →
cordillera → río → ciudad → provincia. Estados en mayúsculas espaciadas; agua y relieve en serif
cursiva, los ríos en color de agua y siguiendo su curso; siempre con halo blanco. El que no entra en su
lugar o queda debajo de un panel no se dibuja (D102): un panel que tapa el mapa lleva `data-covers-map`.
Aparecen y se van con un fundido, y no cambian de lugar mientras entren donde están (D104).

## 6. Movimiento
Comunica un cambio de estado o no existe. Entrar 160 ms, salir 110 ms, mapa 200 ms; nada rebota. Con
`prefers-reduced-motion` todas las duraciones son 0 y la cámara salta en lugar de volar.

## 7. Accesibilidad
- Foco: anillo de 2 px separado 2 px, siempre visible y nunca tapado por la barra superior ni la de
  tiempo (WCAG 2.2, 2.4.11).
- Todo control mide al menos 24 px (2.5.8); el normal, 32.
- El color nunca es la única señal: los semánticos llevan ícono y texto; las series de un gráfico,
  leyenda, lectura con el cursor y vista de tabla; los modos de mapa, leyenda.
- Lo que aparece al pasar el mouse también aparece con el foco y se cierra con Escape.
- Todo lo del mapa se puede hacer con teclado: mover, girar y acercar. Seleccionar, desde los eventos,
  las listas del resumen y los enlaces.
- Con el zoom del navegador al 200 % (1.4.4) nada se corta ni se encima: por debajo de 1000 px los
  bloques van uno debajo del otro y la página se desplaza. No es una versión para teléfono. El E2E lo
  verifica en crear, vivo, resumen y ficha.

## 8. Componentes
Se importan de `@ws/ui/components`, `/charts`, `/icons` y `/layout`. Reciben datos ya formateados y
**todos los textos por props**: no conocen el motor ni i18n. Cada uno está en la galería con sus
estados.

| Necesito… | Uso | No uso |
|---|---|---|
| Una acción | `Button` (una sola `primary` por pantalla), `ButtonLink` si navega | `IconButton`, salvo cerrar, volver, plegar o ayuda |
| Elegir entre 2 a 5 opciones | `Segmented`; `RadioList` si cada una lleva aclaración (`notes="below"` si es una frase) | `Select`, que es para más de 5 |
| Guardar controles que pocos tocan | `Disclosure` (`<details>` nativo) | Esconder algo que hace falta para seguir, o un error |
| Aclarar un control | `Tooltip` | Tooltip con información que no está en otro lado |
| Algo corto al lado del botón | `Popover` | `Dialog`, que es el último recurso |
| Confirmar algo que no se deshace | `Dialog` con `cancelLabel` | Toast |
| Avisar que algo ya pasó | `useToast` | Toast para un error que pide una acción: va en `Notice` |
| Nombrar una entidad | `EntityLink` (con `preview`) | Texto suelto |
| Rótulo y valor | `Facts`; `Figure` para la cifra principal de una página | Tarjetas |
| Muchas filas | `DataTable`: `number` y `date` a la derecha, solo `number` con cifras tabulares | |
| Explicar un valor | `Breakdown`: cada barra es lo que ese término cambió, en el orden del motor | Barras proporcionales al factor |
| Eventos | `EventList` (`ticker` o `history`) | |
| Una serie | `Chart` (`line`, `area`, `bars`), hasta 6 series | Doble eje, torta |

**Nativo primero (D73).** Radios, deslizador y campo de texto son controles del navegador. Base UI
queda para diálogo, popover, tooltip, tarjeta, select, pestañas y toast. "Crear" no debe importar
ninguno; lo que trae Base UI va en su propio archivo (L-033).

**Teclado de la vista en vivo:** espacio (pausa), 1–4 (velocidad), M (modo de mapa), ←/→ (100 años;
con ⇧, 1.000), `[` (plegar el riel), Esc (cerrar la ficha), `?` (ayuda). Con un diálogo abierto, Esc
cierra solo el diálogo. Los de una sola tecla se apagan en la ayuda (WCAG 2.1.4). En las
páginas no corren: ahí el teclado es del navegador. La cámara usa W, A, S, D (mover), Q y E (girar), + y − (zoom).

**Solo especificados** (sin código hasta su fase, D64):
- `GenealogyNode` (P7, P11): emblema, nombre y años; filete fuerte en la línea que reinó.
- `MiniMap` (P11): el mapa del atlas a 240 × 120, sin rótulos, con el recuadro de la vista en tinta.
- `SearchField` (P11): `TextField` con resultados agrupados por tipo; flechas y Enter.

### Agregar un componente
1. **¿Hace falta?** Buscá en la tabla de arriba y en la galería. Un componente nuevo necesita datos
   reales del motor con qué probarlo (D64); si es una variante, va como prop del que ya existe.
2. **Nativo primero** (D73). Base UI solo si flota o si el teclado es difícil.
3. **Archivos** en `packages/ui/src/components/`: `Nombre.tsx` + `Nombre.module.css`, exportado en
   `index.ts`. Si trae Base UI, en su propio archivo (L-033). Los cálculos van aparte, en un
   `nombre-model.ts` con tests.
4. **Props:** datos ya formateados y todos los textos. Sin motor, sin i18n, sin texto suelto.
5. **Estilo:** solo tokens. Si falta un valor, se agrega en `tokens/*.ts` con su test y se corre
   `pnpm --filter @ws/ui tokens`. Un par de colores nuevo entra en `CONTRAST_PAIRS`.
6. **Galería:** una historia por estado en `tools/gallery/src/stories/`: normal, vacío, cargando,
   error, deshabilitado y texto largo, los que apliquen. axe recorre la página sola.
7. **Teclado:** si se opera, sumá su prueba en `tools/gallery/tests/gallery.spec.ts`.
8. **Verificación:** `pnpm check`, el E2E de la galería y una mirada a 1280, 1440 y 2560 px.
9. **Documentación:** una fila en la tabla de §8, con cuándo **no** usarlo.

## 9. Voz y textos
La voz es la de un buen atlas: sobria, precisa y curiosa. Da el dato, la causa y la fecha; no
dramatiza ni felicita. Los textos viven en `packages/i18n/src/locales/{es,en}.ts`.

**Tono y persona (D74)**
- **Español:** rioplatense con voseo ("Elegí un planeta", "podés mirarla"). Nunca "tú" ni "usted".
- **Inglés:** ortografía de Estados Unidos ("color", "plow"), con "you" cuando haga falta.
- La app habla en primera persona solo si algo falla de su lado ("No encontramos el mundo…").
- De un personaje no se supone el género: "Hereda: Oju", no "Heredero de: Oju"; en inglés, "Heir to".

**Cómo se escribe cada cosa**
| Qué | Regla | Sí | No |
|---|---|---|---|
| Botón | Verbo que dice qué va a pasar | "Generar mundo", "Sí, borrar" | "Aceptar", "OK" |
| Título de gráfico | La conclusión, con el dato | "Quedan 73 estados; llegó a haber 112, en 1511 a.C." | "Estados en el tiempo" |
| Evento | Presente, sujeto primero, sin adjetivos | "Ichoha y Moja combaten en la provincia 128" | "¡Épica batalla!" |
| Error | Qué falló + la causa; si se puede, qué hacer | "No se pudo copiar. Seleccioná el link y copialo a mano." | "Ups, algo salió mal" |
| Vacío | Qué falta + cómo llenarlo | "Todavía no hay mundos guardados. Guardá uno desde la vista en vivo…" | "Sin datos" |
| Dato que no aplica | Se cambia la fila, no se rellena | "Edad: 16 años" | "Muerte: vive" |
| Ayuda de un campo | Una oración, debajo del campo | "La misma semilla genera siempre el mismo mundo." | Texto dentro del campo |

**Mayúsculas:** solo la inicial de la oración o del rótulo y los nombres propios. En inglés también
("Saved worlds", no "Saved Worlds").

**Puntuación:** las oraciones completas llevan punto; los rótulos, botones y títulos, no. Sin
exclamaciones, sin emojis y sin rayas largas.

**Números, fechas y unidades**
| Qué | Español | Inglés | Con |
|---|---|---|---|
| Año | 12.000 a.C. · 1900 d.C. | 12,000 BC · 1900 AD | `formatYear`; no hay año 0 |
| Cantidad | 26.396.097 | 26,396,097 | `formatNumber` |
| Cantidad en un gráfico | 420,7 M | 420.7M | `formatCompact` |
| Porcentaje | 6,3 % | 6.3% | Espacio duro en español |

- Toda cifra lleva unidad: en el valor, en el rótulo de la columna o en el subtítulo del gráfico.
- El número no se separa de su era ni de su %: `\u00a0` en la plantilla.
- Singular y plural con las claves `_one` y `_other` de i18next: `count` elige la forma y `total` es
  el número ya formateado. "Queda un solo estado", no "Quedan 1 estados".

**Una palabra por cosa**
| Español | Inglés | No |
|---|---|---|
| mundo | world | partida, mapa |
| semilla | seed | código |
| estado | state | reino, imperio, polity |
| asentamiento | settlement | ciudad (es un nivel) |
| personaje | character | persona, héroe |
| ficha | card | perfil, detalle |
| huella | fingerprint | hash |
| historia | history | partida, log |
| motor | engine | versión de la app |

**Al sumar un texto:** la clave va en `es` y en `en` en el mismo commit (el tipo lo exige). Las
entidades sin nombre llevan artículo dentro de una oración ("en la provincia 128") y no en una tabla
("provincia 128"). Leelo en la pantalla más angosta: en la lista de eventos entran unos 40
caracteres.

## 10. Checklist anti-slop
Se marca en cada pantalla nueva y en el REPORT de la fase.
- [ ] Ningún gradiente que no sea una rampa de datos
- [ ] Ningún panel translúcido ni desenfoque sobre el mapa
- [ ] Íconos SVG de un solo set; cero emojis
- [ ] Sin tarjetas en grilla ni cajas dentro de cajas
- [ ] Rojo solo para lo actual, lo seleccionado o un error
- [ ] Sin rótulos en mayúsculas sobre cada bloque ni numeración 01/02/03 de adorno
- [ ] Sin franja lateral de color en ítems de lista
- [ ] Sombra solo en lo que flota (popover, diálogo)
- [ ] Cada gráfico titula con su conclusión, verificada contra los datos
- [ ] Datos reales del motor, con unidad; nada inventado
- [ ] Al 200 % de zoom nada se corta; todo se puede hacer sin mouse; cada dato leído tiene sentido (L-035)
- [ ] Revisada con `ui-ux-pro-max`, `frontend-design` e `impeccable` (D70)

Detalle de las anti-referencias: [`design/research.md`](design/research.md) §4.
