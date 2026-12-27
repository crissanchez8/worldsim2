// Constante compartida en un módulo propio: el mapa la usa desde la pantalla de entrada y así no
// arrastra el algoritmo de coloreo al chunk inicial (Rollup no parte módulos).

/** Sin slot: provincia sin dueño, o polity que todavía no nació a esa fecha. */
export const NO_SLOT = 255;
