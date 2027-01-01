# ADR-009 · Erosión en TypeScript, a dos resoluciones

| | |
|---|---|
| **Fecha** | 2026-12-30 |
| **Estado** | Aceptado (D76). Falta la medición en Firefox (ver "Evidencia") |
| **Fase** | P3 (P3.1, P3.2 y P3.5) |
| **Decisión en log** | D76 |

## Contexto
El plan dejaba abierto si la erosión iba en TypeScript, en WASM (Rust) o en la GPU. La regla es
que un mismo link dé el mismo mundo en cualquier computadora (determinismo), y el criterio de salida
de P3 es un mundo mediano en 20 s o menos en Chrome y Firefox.

## Decisión
TypeScript, con el trabajo pesado a **media resolución** (1024×512) y una pasada final corta a
resolución completa. Tope propio de **12 s en Node** para todo el worldgen; si se pasa después de
optimizar, se vuelve a esta decisión con números.

## Cómo funciona
- **Red de drenaje** (`Router`): inundación por prioridad desde la costa (Barnes 2014). Dentro de una
  depresión el agua cruza por lo más hondo, no en línea recta. Un desvío fijo por celda evita que
  D8 mande todos los ríos de una ladera por la misma dirección (Fairfield y Leymarie 1991).
- **Cavado** (`erode`): stream power implícito (Braun y Willett 2013), estable con pasos grandes.
  39 iteraciones a media resolución y 12 a resolución completa. La red se recalcula cada 3.
- **Sedimento:** baja con el agua, levanta por igual el fondo de los lagos y el resto llega al mar,
  donde una parte forma los deltas. La masa se conserva (hay un test).
- **Altura:** después de erosionar, un estiramiento monótono lleva la tierra sobre 2.000 m a un valor
  sorteado entre 9 y 15 %. No cambia hacia dónde corre el agua.

## Opciones descartadas
| Opción | Por qué no |
|---|---|
| WASM (Rust) | Suma un lenguaje y una cadena de compilación. No hace falta: entra en el tope con margen |
| GPU (WebGPU compute) | El mismo link podría dar mundos distintos en dos computadoras |
| Todo a resolución completa | Unas 4 veces más caro por iteración, y necesita más iteraciones |

## Evidencia
Mundo mediano, semilla 1, continentes, motor 0.3.0, M1 Pro:

| Dónde | Worldgen completo | Tope |
|---|---|---|
| Node 24 (`ws bench`) | 7,3 s (antes 3,8 s) | 12 s |
| Chrome instalado (`measure-live.mjs`) | 6,9 s | 20 s |
| Firefox | **sin medir**: el Firefox de Playwright no arranca en esta máquina. Lo mide el CI | 20 s |

Por etapa en Node: placas 1,4 s · relieve y erosión gruesa 1,0 s · erosión fina 2,8 s · hidrología
0,6 s · todo lo demás 1,5 s.

**Al cerrar P3 (motor 0.9.0), con clima, suelos, provincias v2 y todo lo demás:** 9,4 s en Node y 8,3 s en
Chrome. Firefox sigue sin medir.

## Consecuencias
- Quedan unos 4,5 s de margen en Node para clima, biomas, suelos y provincias v2.
- El `ws bench` informa cada etapa por separado, así se ve cuál se encarece.
