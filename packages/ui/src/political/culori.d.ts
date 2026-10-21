// Declaración mínima de lo que usa la paleta política de culori 4.0.2 (el paquete no trae tipos; ver
// pnpm-workspace.yaml). Solo desarrollo y tests: la app no importa culori.
declare module 'culori' {
  export interface Color {
    readonly mode: string;
    readonly [channel: string]: number | string | undefined;
  }
  /** Parsea (hex, CSS) o convierte a sRGB; undefined si no se puede. */
  export function rgb(color: string | Color): Color | undefined;
  /** CIEDE2000 (Sharma et al. 2005) sobre CIELAB D65. */
  export function differenceCiede2000(
    kl?: number,
    kc?: number,
    kh?: number,
  ): (a: Color, b: Color) => number;
  /** Simulación de daltonismo de Machado et al. 2009; severidad 0..1 (1 = dicromacia). */
  export function filterDeficiencyProt(severity?: number): (color: Color) => Color;
  export function filterDeficiencyDeuter(severity?: number): (color: Color) => Color;
  export function filterDeficiencyTrit(severity?: number): (color: Color) => Color;
}
