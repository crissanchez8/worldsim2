# Design System de worldSim2

> Versión 0.1 (P2.4): concepto, tokens, guía cartográfica y reglas. Los componentes se suman en
> P2.5–P2.9 y la voz en P2.10. **Fuente de verdad de los valores:** `packages/ui/src/tokens/*.ts`;
> este documento explica cuándo usar cada cosa.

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
- Ningún color literal fuera de los tokens (la guardia automática entra al re-vestir, P2.11).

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

**Fronteras.** La política es el tono del propio relleno, oscurecido, con halo blanco de 4 px. La de
provincia es gris y aparece solo de cerca.

**Relieve y agua.** Tintes por elevación, apagados, con sombra violácea. El agua se oscurece con la
profundidad.

**Rampas de los modos de mapa**
| Rampa | Para qué | Ejemplos |
|---|---|---|
| `quantity` (azul) | Cantidad de gente o cosas | Densidad, urbanización |
| `value` (tierra) | Valor o intensidad | Riqueza, precios, control |
| `diverging` (azul – neutro – óxido) | Por debajo y por encima de una referencia | Crecimiento, estabilidad |
| `BIOME_COLOR` | 9 categorías | Biomas |

Los tests exigen claridad monótona y pasos vecinos distinguibles en visión normal, protanopia,
deuteranopia y tritanopia.

**Rótulos** (se dibujan desde P3.13). Orden de prioridad: estado → mar → capital → cordillera →
ciudad → provincia. Estados en mayúsculas espaciadas; agua y relieve en serif cursiva; siempre con
halo blanco.

## 6. Movimiento
Comunica un cambio de estado o no existe. Entrar 160 ms, salir 110 ms, mapa 200 ms; nada rebota. Con
`prefers-reduced-motion` todas las duraciones son 0 y la cámara salta en lugar de volar.

## 7. Accesibilidad
- Foco: anillo de 2 px separado 2 px, siempre visible y nunca tapado por la barra superior ni la de
  tiempo (WCAG 2.2, 2.4.11).
- Todo control mide al menos 24 px (2.5.8); el normal, 32.
- El color nunca es la única señal: los semánticos llevan ícono y texto; las series de un gráfico,
  trazo distinto y etiqueta directa; los modos de mapa, leyenda.
- Lo que aparece al pasar el mouse también aparece con el foco y se cierra con Escape.

## 8. Checklist anti-slop
Se marca en cada pantalla nueva y en el REPORT de la fase.
- [ ] Ningún gradiente que no sea una rampa de datos
- [ ] Ningún panel translúcido ni desenfoque sobre el mapa
- [ ] Íconos SVG de un solo set; cero emojis
- [ ] Sin tarjetas en grilla ni cajas dentro de cajas
- [ ] Rojo solo para lo actual, lo seleccionado o un error
- [ ] Sin rótulos en mayúsculas sobre cada bloque ni numeración 01/02/03 de adorno
- [ ] Sin franja lateral de color en ítems de lista
- [ ] Sombra solo en lo que flota (popover, diálogo)
- [ ] Cada gráfico titula con su conclusión y etiqueta las series sobre la línea
- [ ] Datos reales del motor, con unidad; nada inventado
- [ ] Revisada con `ui-ux-pro-max`, `frontend-design` e `impeccable` (D70)

Detalle de las anti-referencias: [`design/research.md`](design/research.md) §4.
