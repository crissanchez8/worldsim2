// Espacio, forma, capas y movimiento (P2.4, D68).

/** Espaciado (px), base 4. */
export const SPACE = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

/** Radios (px): casi recto; solo los controles se suavizan. */
export const RADIUS = { none: 0, control: 3 } as const;

/** Filetes (px): el fuerte abre cada bloque y reemplaza a la caja. */
export const RULE = { hairline: 1, strong: 2, focus: 2, focusOffset: 2 } as const;

/** Alto de un control (px): 32 en la UI densa; 24 es el mínimo de WCAG 2.2 AA (2.5.8). */
export const CONTROL = { compact: 24, regular: 32, large: 40 } as const;

/** Elevación: solo lo que flota sobre otra cosa. Los paneles van opacos y sin sombra. */
export const SHADOW = {
  popover: '0 2px 6px rgb(31 31 31 / 0.16)',
  dialog: '0 4px 8px rgb(31 31 31 / 0.2)',
} as const;

/** Orden de apilado. */
export const LAYER = {
  map: 0,
  panel: 10,
  bar: 20,
  dropdown: 30,
  backdrop: 40,
  dialog: 50,
  toast: 60,
  tooltip: 70,
} as const;

/** Estructura de escritorio (px). */
export const LAYOUT = {
  topBar: 56,
  rail: 216,
  inspector: 344,
  minWidth: 1280,
  maxWidth: 2560,
} as const;

/** Movimiento: comunica un cambio de estado o no existe. Con movimiento reducido, 0 ms. */
export const MOTION = {
  duration: {
    /** Puntero, foco, presionado (ms). */
    instant: 90,
    /** Aparece o cambia un elemento (ms). */
    enter: 160,
    /** Desaparece: más rápido que al entrar (ms). */
    exit: 110,
    /** El relleno del mapa cambia de año o de modo (ms). */
    map: 200,
  },
  easing: {
    enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
    exit: 'cubic-bezier(0.7, 0, 0.84, 0)',
  },
} as const;
