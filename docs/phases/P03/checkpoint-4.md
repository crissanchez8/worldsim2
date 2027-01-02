# P3 · Checkpoint 4: cierre

**Fecha:** 2027-01-01 · **Estado:** 🧪 esperando a Cristian · Motor 0.9.0

## 1. Seis mundos, uno por tipo de mapa
A la izquierda, el planeta entero con sus biomas. A la derecha, la app en el año 1000, en la zona con más
estados. Cualquiera se abre en "Crear" con esa semilla, tamaño mediano y ese tipo de mapa.

| Mundo | Planeta | Año 1000 en la app |
|---|---|---|
| Continentes · semilla 7 | ![](img/cierre-continents-7-biomas.jpg) | ![](img/cierre-continents-7-politico.jpg) |
| Pangea · semilla 2 | ![](img/cierre-pangaea-2-biomas.jpg) | ![](img/cierre-pangaea-2-politico.jpg) |
| Archipiélago · semilla 3 | ![](img/cierre-archipelago-3-biomas.jpg) | ![](img/cierre-archipelago-3-politico.jpg) |
| Continentes chicos · semilla 4 | ![](img/cierre-smallContinents-4-biomas.jpg) | ![](img/cierre-smallContinents-4-politico.jpg) |
| Mar interior · semilla 11 | ![](img/cierre-inlandSea-11-biomas.jpg) | ![](img/cierre-inlandSea-11-politico.jpg) |
| Costas fractales · semilla 6 | ![](img/cierre-fractal-6-biomas.jpg) | ![](img/cierre-fractal-6-politico.jpg) |

## 2. La app
| "Crear" | Génesis | Resumen |
|---|---|---|
| ![](img/cierre-app-crear.jpg) | ![](img/cierre-app-genesis.jpg) | ![](img/cierre-app-resumen.jpg) |

## 3. Qué mirar
- ¿Los planetas te resultan creíbles y distintos entre sí?
- ¿Las fronteras siguen ríos y montañas de forma natural?
- ¿Se leen bien los nombres, de lejos y de cerca?

## 4. Lo que sé que no está bien
- **Un mundo puede tardar demasiado en tener estados.** En 80 historias pasó una vez: la pangea 8 inventa
  la agricultura en el 772 a.C. y no tiene estados hasta cerca del 500 d.C. Estimo que le pasa a 1 de
  cada 20 pangeas y a 1 de cada 100 de los otros mapas. La agricultura sigue siendo un sorteo anual de
  P1; P4 la reemplaza por domesticación.
- **Las fronteras se congelan** cuando la población llega a su techo: hay guerras, pero casi ninguna
  provincia cambia de manos. Ya pasaba en P1. Lo mueven P4 (alimento), P7 (crisis) y P9 (guerras).
- **El mapa abre donde hay tierra, no donde hay gente:** en algunos mundos, los estados quedan fuera de
  la primera vista.

## 5. Lo que tenés que medir vos
Dos navegadores que no puedo abrir en esta Mac. Con la rama subida, alcanza con abrir el link del
preview; hasta entonces, desde la terminal:

```bash
pnpm --filter @ws/web build && pnpm --filter @ws/web preview --port 4176
```

Y abrí `http://localhost:4176/mundo?seed=1&size=medium&map=continents&land=0.3`. El tiempo se lee en la
consola del navegador, escribiendo `__map.load.worldgenMs` (está en milisegundos).

| Navegador | Qué medir | Referencia |
|---|---|---|
| Firefox | Generar el mundo. Tiene que dar 20.000 o menos | Chrome: 8.256 |
| Safari | Generarlo y después recargar la página. En P1 la recarga tardó 5 veces más | En P1: 3.600 y 19.100 |
