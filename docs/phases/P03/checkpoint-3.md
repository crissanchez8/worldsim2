# P3 · Checkpoint 3: maquetas de "Crear" y del mapa

**Fecha:** 2027-01-01 · **Estado:** aprobado por Cristian el mismo día ("Apruebo las dos"; D101 y D102).

**Verlas:** `pnpm --filter @ws/gallery dev`, páginas "Crear, con génesis" (`#/crear`) y "Mapa con
rótulos y modos" (`#/atlas`). Las dos usan componentes del Design System, y mundos, tiempos y nombres
que salieron del motor 0.8.0 (semilla 1). Los dos mundos de la lista de guardados son de ejemplo.

## 1. "Crear" (P3.12)
- **Seis planetas listos**, cada uno con una línea que dice qué tiene de distinto: Como la Tierra,
  Pangea joven, Islas cálidas, Mar interior, Era de hielo y Mundo viejo. Con 10 semillas cada uno, en
  tamaño chico, el motor no rechazó ninguno (60 de 60).
- **El mapa de ejemplo** es de la semilla 1 y lo dice. Son seis imágenes fijas de 62 a 85 kB, que se
  bajan de a una.
- **Ajustar a mano** esconde los cinco controles de P3.11. Si tocás uno, el planeta pasa a "A medida".
- **La génesis** reemplaza al ejemplo cuando apretás "Generar mundo": placas, montañas, erosión,
  lluvia, ríos, vegetación, suelos y provincias, y al final los mares reciben su nombre.
  - Muestra cada resultado cuando el motor lo termina: unos 9,5 s en total, sin demoras agregadas. Si
    llegan dos muy seguidos, saltea los del medio.
  - Al terminar, el mundo se abre solo.
  - Con "menos movimiento" activado en el sistema, son 9 cuadros fijos y sin fundidos.

## 2. Mapa (P3.13)
- **Cinco modos:** Político, Terreno, Biomas, Relieve y Fertilidad. Salen "Un color por provincia" y
  "Sin relleno", que eran de prueba: Terreno ocupa su lugar.
- **Rótulos:** el nombre de cada estado sigue la forma de su territorio. En los modos físicos se ven
  cordilleras y ríos en vez de estados. Las ciudades llevan nombre solo de cerca.
- **Costas y fronteras suaves**, sin escalones.
- Un rótulo que no entra, o que quedaría debajo de un panel, no se dibuja.

## 3. Cambios que pide al Design System
| Cambio | Por qué |
|---|---|
| Componente nuevo `Disclosure`, con `<details>` nativo | No hay ninguno para plegar controles, y "Crear" no puede traer Base UI (D73) |
| `RadioList` con la aclaración debajo | Al lado, una línea larga se parte en columnas angostas |
| Estilo `river` en `MAP_LABEL` | Los ríos no tenían; la maqueta usa el de las cordilleras, en color de agua |
| Cordilleras con nombre también de lejos, solo en los modos físicos | Hoy la guía las muestra recién a distancia media |

## 4. Lo que la maqueta no prueba
- **Velocidad.** Las imágenes se pintaron antes, y calcular los rótulos de una vista tardó entre 75 y
  390 ms sin optimizar. En la app hay que recalcularlos solo cuando cambia el territorio o el zoom, y
  por partes, para no trabar el mapa.
- **La cámara inclinada.** La maqueta es plana; en la app el relieve es 3D y los rótulos van en una
  capa propia (D79).
- **El teletipo.** No está en la maqueta; en la app sigue como hoy.

## 5. Verificación
E2E de la galería (axe y teclado) en verde, 27 de 27. "Crear" no desborda a 640 ni a 1280 px.
Checklist anti-slop del Design System, revisada.
