// Texturas de GPU y materiales TSL del mapa (un solo código para WebGPU y WebGL2, ADR-006).
//
// Terreno: el vertex shader desplaza la grilla del chunk leyendo la altura en XZ de mundo; el
// fragment calcula normales por diferencias centrales (el detalle de luz no depende del LOD), el
// color de la tierra según el modo, el agua por profundidad (lagos aparte), el relleno político, las
// costas y las fronteras. Las costas salen de un campo suavizado (B-spline cúbica) y las fronteras, de
// una votación entre las 9 celdas vecinas: las dos son curvas suaves aunque la grilla sea cuadrada, y se
// sabe a cuántos px quedan (P3.13).
import {
  abs,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  Fn,
  fract,
  fwidth,
  If,
  instancedBufferAttribute,
  length,
  max,
  min,
  mix,
  mod,
  modelWorldMatrix,
  normalize,
  positionLocal,
  positionWorld,
  round,
  select,
  smoothstep,
  sqrt,
  sRGBTransferEOTF,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  ClampToEdgeWrapping,
  DataTexture,
  DoubleSide,
  HalfFloatType,
  type InstancedBufferAttribute,
  LinearFilter,
  MeshBasicNodeMaterial,
  NearestFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  UnsignedByteType,
} from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { BATTLE_SEGMENTS, BATTLE_STROKE } from '@ws/ui/tokens';
import { BATTLES, LIGHT, MAX_DEPTH_M, RIVERS, SKIRT_DEPTH } from './config';
import { CAPITAL_RANK } from './markers';
import { MAP_STYLE } from './style';
import type { ColorMode } from './colors';
import { FERTILITY_FULL } from './scales';
import { COLOR_TABLE_WIDTH } from './textures';

/** Valor del uniform `mode` para cada modo del mapa. */
export const MODE_INDEX: Readonly<Record<ColorMode, number>> = {
  political: 0,
  terrain: 1,
  biome: 2,
  relief: 3,
  fertility: 4,
};

export function createMapUniforms() {
  return {
    /** Modo del mapa (`MODE_INDEX`). */
    mode: uniform(0),
    /** Píxeles de pantalla por px CSS: los grosores de los tokens son px CSS. */
    dpr: uniform(1),
    /** Elevación (m) → altura (celdas): exageración × relieve del zoom semántico. */
    heightScale: uniform(0),
    /** Lo mismo para el sombreado. */
    shadeScale: uniform(0),
    fillOpacity: uniform(0),
    provinceBorderAlpha: uniform(0),
    riverMinT: uniform(0),
    /** Grosor de la frontera política (px). */
    politicalBorderPx: uniform(1),
    /** Nivel mínimo de los asentamientos que se dibujan. */
    settlementMinLevel: uniform(0),
    /** 2·tan(fov/2) / alto del canvas (px CSS): celdas por px por celda de distancia. */
    pxScale: uniform(0.001),
    /** X de la cámara (wrap de los marcadores instanciados). */
    cameraX: uniform(0),
    /** Provincia seleccionada (0 = ninguna). */
    selected: uniform(0),
    /** Nivel del mar del año mostrado (m; 0 = el de hoy). */
    seaLevel: uniform(0),
    /** Valor del campo de orilla en la costa de ese año (`shoreLevel`). */
    shoreLevel: uniform(0),
    /** Parte del deshielo que ya pasó (0–1). */
    melted: uniform(1),
  };
}
export type MapUniforms = ReturnType<typeof createMapUniforms>;

export interface MapTextures {
  /** RGBA16F lineal: elevación (m), máscara de lago, orilla y hielo. Repite en U (wrap E-O). */
  readonly relief: DataTexture;
  /** RG8 NEAREST: id de provincia de 16 bits. */
  readonly ids: DataTexture;
  /** RGBA8 lineal: color del bioma y fertilidad. Vacía hasta que se usa un modo físico. */
  readonly ground: DataTexture;
  /** RGBA8 NEAREST: color por provincia (tabla de `COLOR_TABLE_WIDTH` de ancho). */
  readonly colors: DataTexture;
  /** Columnas y filas del ráster (celdas). */
  readonly cols: number;
  readonly rows: number;
}

function dataTexture(
  data: Uint8Array | Uint16Array,
  width: number,
  height: number,
  format: typeof RGBAFormat | typeof RGFormat,
  type: typeof UnsignedByteType | typeof HalfFloatType,
  filter: typeof LinearFilter | typeof NearestFilter,
  repeatU: boolean,
): DataTexture {
  const tex = new DataTexture(data, width, height, format, type);
  tex.colorSpace = NoColorSpace;
  tex.wrapS = repeatU ? RepeatWrapping : ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.magFilter = filter;
  tex.minFilter = filter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createMapTextures(
  width: number,
  height: number,
  texels: {
    readonly relief: Uint16Array;
    readonly ids: Uint8Array;
    readonly colors: Uint8Array;
  },
): MapTextures {
  const tableHeight = texels.colors.length / 4 / COLOR_TABLE_WIDTH;
  return {
    relief: dataTexture(
      texels.relief,
      width,
      height,
      RGBAFormat,
      HalfFloatType,
      LinearFilter,
      true,
    ),
    ids: dataTexture(texels.ids, width, height, RGFormat, UnsignedByteType, NearestFilter, true),
    ground: dataTexture(
      new Uint8Array(width * height * 4),
      width,
      height,
      RGBAFormat,
      UnsignedByteType,
      LinearFilter,
      true,
    ),
    colors: dataTexture(
      texels.colors,
      COLOR_TABLE_WIDTH,
      tableHeight,
      RGBAFormat,
      UnsignedByteType,
      NearestFilter,
      false,
    ),
    cols: width,
    rows: height,
  };
}

/** Color sRGB 0–255 → vec3 lineal (constante del shader). */
function linear(rgb: readonly number[]) {
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return vec3(f(rgb[0] ?? 0), f(rgb[1] ?? 0), f(rgb[2] ?? 0));
}

const SUN = (() => {
  const [x, y, z] = LIGHT.sun;
  const len = Math.hypot(x, y, z);
  return { x: x / len, y: y / len, z: z / len };
})();
/** Borde del hielo: transición en unidades del deshielo (fraction). */
const ICE_EDGE = 0.05;
/** Valor de la máscara de lago suavizada en la orilla (fraction): uno de una celda no llega a 0,5. */
const LAKE_SHORE = 0.4;
/** Medio ancho de la transición en el borde de una línea (px CSS). */
const LINE_SOFT_PX = 0.35;
/** Terreno: cuánto se apaga el color del bioma y cuánto tinte de altura lleva (fraction). */
const TERRAIN = { grey: 0.28, tint: 0.4 } as const;
/** Sombra de relieve en los modos donde el color es el dato (fraction de la normal). */
const SOFT_SHADE = 0.45;
/**
 * Elevación extra de los ríos por celda de distancia a la cámara (celdas/celda): de lejos el LOD
 * grueso tapa los valles con la cuerda de sus triángulos.
 */
const RIVER_LIFT_PER_DISTANCE = 0.003;

type Vec2Node = Node<'vec2'>;
type FloatNode = Node<'float'>;

/** sRGB → lineal en el shader (los tipos de three devuelven un `Node` sin tipo). */
function decodeSrgb(color: Node<'vec3'>): Node<'vec3'> {
  return sRGBTransferEOTF(color) as unknown as Node<'vec3'>;
}

function uvOf(xz: Vec2Node, width: number, height: number): Vec2Node {
  return xz.add(0.5).div(vec2(width, height));
}

/**
 * Altura del relieve dibujado en el XZ de mundo (la misma en terreno, ríos y marcadores). La
 * plataforma que estuvo en seco se dibuja llana: sus 80 m no se notarían.
 */
function surfaceHeight(tx: MapTextures, u: MapUniforms, xz: Vec2Node): FloatNode {
  const elev = texture(tx.relief, uvOf(xz, tx.cols, tx.rows)).r;
  return max(elev, 0).mul(u.heightScale);
}

/** Ancho mínimo de `fwidth` (unidades del campo por px) para no dividir por cero en zonas planas. */
const MIN_FWIDTH = 1e-6;

/**
 * Línea antialiasada sobre las isolíneas enteras de un campo continuo (retícula):
 * 1 sobre la línea, 0 a más de `px` píxeles.
 */
function isoLine(field: FloatNode, px: number): FloatNode {
  const dist = abs(fract(field.sub(0.5)).sub(0.5)).div(max(fwidth(field), MIN_FWIDTH));
  return float(1).sub(min(dist.div(px), 1));
}

/**
 * Lee una textura lineal con una B-spline cúbica: 4 lecturas que valen por 16. El resultado tiene
 * curvatura continua, así que sus isolíneas no muestran la grilla.
 */
function smoothTexture(tex: DataTexture, xz: Vec2Node, width: number, height: number) {
  const cell = floor(xz).toVar();
  const f = xz.sub(cell).toVar();
  const g = float(1).sub(f).toVar();
  const w0 = g.mul(g).mul(g).div(6);
  const w1 = f.mul(f).mul(f.mul(3).sub(6)).add(4).div(6);
  const w3 = f.mul(f).mul(f).div(6).toVar();
  const low = w0.add(w1).toVar();
  const high = float(1).sub(low).toVar();
  const size = vec2(width, height);
  // Cada lectura bilineal cae entre dos celdas, corrida según sus pesos.
  const a = cell.add(w1.div(low)).sub(0.5).div(size).toVar();
  const b = cell.add(w3.div(high)).add(1.5).div(size).toVar();
  const row = (v: FloatNode) => mix(texture(tex, vec2(b.x, v)), texture(tex, vec2(a.x, v)), low.x);
  return mix(row(b.y), row(a.y), low.y);
}

/** Una de las 9 celdas que votan: su peso, cómo cambia ese peso en X y en Z, y qué vota. */
interface Ballot {
  readonly weight: FloatNode;
  readonly slope: Vec2Node;
  readonly key: FloatNode;
}

/**
 * Votación entre las celdas vecinas con pesos de una B-spline cuadrática: quién gana en este punto,
 * quién le sigue (−1 = nadie) y a cuántos px está la frontera entre los dos. Es una curva suave.
 */
function vote(ballots: readonly Ballot[], dx: Vec2Node, dz: Vec2Node) {
  /** La celda que más pesa entre las que no votan a `except`. */
  const heaviest = (except: FloatNode | null) => {
    let weight = float(0) as FloatNode;
    let key = float(-1) as FloatNode;
    for (const b of ballots) {
      const w = except ? select(b.key.equal(except), 0, b.weight) : b.weight;
      const wins = w.greaterThan(weight);
      key = select(wins, b.key, key).toVar();
      weight = max(weight, w).toVar();
    }
    return key;
  };
  const first = heaviest(null);
  const second = heaviest(first);
  // Diferencia de votos y su pendiente: su cociente es la distancia a la frontera.
  let lead = float(0) as FloatNode;
  let slope = vec2(0) as Vec2Node;
  for (const b of ballots) {
    const side = select(b.key.equal(first), 1, select(b.key.equal(second), -1, 0)).toVar();
    lead = lead.add(b.weight.mul(side)).toVar();
    slope = slope.add(b.slope.mul(side)).toVar();
  }
  const ahead = lead.greaterThanEqual(0);
  const perPx = length(vec2(dot(slope, dx), dot(slope, dz)));
  return {
    top: select(ahead, first, second).toVar(),
    other: select(ahead, second, first).toVar(),
    distance: select(second.lessThan(0), FAR_PX, abs(lead).div(max(perPx, MIN_FWIDTH))).toVar(),
  };
}
/** Distancia (px) cuando no hay frontera cerca. */
const FAR_PX = 1e6;

/** Distancia (px) a donde `field` cruza `level`, negativa por debajo. */
function pxTo(field: FloatNode, level: FloatNode | number): FloatNode {
  return field.sub(level).div(max(length(vec2(dFdx(field), dFdy(field))), MIN_FWIDTH));
}

/**
 * Terreno: tierra según el modo (hipsométrica, bioma o fertilidad) con sombra de relieve, agua por
 * profundidad, relleno y fronteras políticas (en el tono del relleno, con halo blanco), provincias,
 * costa y retícula.
 */
export function terrainMaterial(tx: MapTextures, u: MapUniforms): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  const W = tx.cols;
  const H = tx.rows;
  const tableHeight = tx.colors.image.height;

  const worldXZ = modelWorldMatrix.mul(vec4(positionLocal.x, 0, positionLocal.z, 1)).xz;
  material.positionNode = vec3(
    positionLocal.x,
    surfaceHeight(tx, u, worldXZ).add(positionLocal.y.mul(SKIRT_DEPTH)),
    positionLocal.z,
  );

  /** Línea a `distance` px: 1 hasta `half` px CSS, con borde suave. */
  const line = (distance: FloatNode, half: FloatNode | number): FloatNode => {
    const css = distance.div(u.dpr).sub(half);
    return float(1).sub(smoothstep(-LINE_SOFT_PX, LINE_SOFT_PX, css));
  };

  const landTint = (elev: FloatNode): Node<'vec3'> => {
    const [first, ...rest] = MAP_STYLE.land;
    let color: Node<'vec3'> = linear(first?.[1] ?? MAP_STYLE.sky);
    let from: number = first?.[0] ?? 0;
    for (const [m, next] of rest) {
      color = mix(color, linear(next), smoothstep(from, m, elev));
      from = m;
    }
    return color;
  };
  const fertilityColor = (share: FloatNode): Node<'vec3'> => {
    const ramp = MAP_STYLE.fertility;
    const at = share
      .div(FERTILITY_FULL)
      .clamp(0, 1)
      .mul(ramp.length - 1);
    let color: Node<'vec3'> = linear(ramp[0] ?? MAP_STYLE.sky);
    ramp.slice(1).forEach((next, i) => {
      color = mix(color, linear(next), at.sub(i).clamp(0, 1));
    });
    return color;
  };
  const isMode = (mode: ColorMode) => u.mode.equal(MODE_INDEX[mode]);

  material.colorNode = Fn(() => {
    const xz = positionWorld.xz.toVar();
    const dx = dFdx(xz).toVar();
    const dz = dFdy(xz).toVar();
    const at = uvOf(xz, W, H).toVar();

    // Relieve, orilla y hielo, suavizados.
    const field = smoothTexture(tx.relief, xz, W, H).toVar();
    const elev = field.r;
    const aboveSea = elev.sub(u.seaLevel);
    const toSea = pxTo(field.b, u.shoreLevel).toVar();
    const toLake = pxTo(field.g, LAKE_SHORE).toVar();
    const onShore = toSea.add(0.5).clamp(0, 1).toVar();
    const inLake = toLake.add(0.5).clamp(0, 1).toVar();
    const land = onShore.mul(float(1).sub(inLake)).toVar();

    const du = vec2(1 / W, 0);
    const dv = vec2(0, 1 / H);
    const h = (o: Vec2Node) => max(texture(tx.relief, at.add(o)).r, 0).mul(u.shadeScale);
    const n = normalize(vec3(h(du.negate()).sub(h(du)), 2, h(dv.negate()).sub(h(dv))));
    const light = max(dot(n, vec3(SUN.x, SUN.y, SUN.z)), 0)
      .mul(LIGHT.sunIntensity)
      .add(LIGHT.ambient);
    // Luz relativa a la del llano: 1 = sin cambio, < 1 sombra, > 1 ladera al sol.
    const flatLight = Math.max(SUN.y, 0) * LIGHT.sunIntensity + LIGHT.ambient;
    const shade = light.div(flatLight).toVar();

    // Las 9 celdas vecinas: su provincia y el color de su dueño.
    const center = floor(xz.add(0.5)).toVar();
    const f = xz.sub(center).toVar();
    /** Peso y pendiente de la columna (o fila) −1, 0 o 1 según la posición en la celda. */
    const spline = (v: FloatNode, k: number): readonly [FloatNode, FloatNode] =>
      k === 0
        ? [float(0.75).sub(v.mul(v)), v.mul(-2)]
        : [v.mul(k).add(0.5).pow2().div(2), v.add(k / 2)];
    const provinces: Ballot[] = [];
    const owners: Ballot[] = [];
    for (const j of [-1, 0, 1]) {
      for (const i of [-1, 0, 1]) {
        const [wx, sx] = spline(f.x, i);
        const [wz, sz] = spline(f.y, j);
        const s = texture(tx.ids, uvOf(center.add(vec2(i, j)), W, H));
        const id = round(s.r.mul(255))
          .add(round(s.g.mul(255)).mul(256))
          .toVar();
        const col = texture(
          tx.colors,
          vec2(
            mod(id, COLOR_TABLE_WIDTH).add(0.5).div(COLOR_TABLE_WIDTH),
            floor(id.div(COLOR_TABLE_WIDTH)).add(0.5).div(tableHeight),
          ),
        ).toVar();
        // Votan solo las provincias que son tierra a esta fecha (`SUBMERGED_RGBA` = bajo el mar).
        const dry = step(0.5, id)
          .mul(float(1).sub(step(0.5, col.r.sub(col.a))))
          .toVar();
        const weight = wx.mul(wz).mul(dry).toVar();
        const slope = vec2(sx.mul(wz), wx.mul(sz)).mul(dry).toVar();
        provinces.push({ weight, slope, key: id });
        // El color entero en un número (exacto en 24 bits): dos dueños vecinos nunca lo comparten.
        const rgb = round(col.rgb.mul(255));
        owners.push({
          weight,
          slope,
          key: rgb.x.add(rgb.y.mul(256)).add(rgb.z.mul(65536)).toVar(),
        });
      }
    }
    const colorOf = (key: FloatNode): Node<'vec3'> =>
      decodeSrgb(
        vec3(mod(key, 256), mod(floor(key.div(256)), 256), floor(key.div(65536))).div(255),
      );

    // Tierra.
    const base = landTint(elev).toVar();
    const strength = float(1).toVar();
    If(isMode('terrain').or(isMode('biome')).or(isMode('fertility')), () => {
      const ground = smoothTexture(tx.ground, xz, W, H).toVar();
      If(isMode('terrain'), () => {
        const biome = ground.rgb;
        const grey = vec3(dot(biome, vec3(0.3, 0.59, 0.11)));
        base.assign(mix(decodeSrgb(mix(biome, grey, TERRAIN.grey)), base, TERRAIN.tint));
      })
        .ElseIf(isMode('biome'), () => {
          base.assign(decodeSrgb(ground.rgb));
          strength.assign(SOFT_SHADE);
        })
        .Else(() => {
          base.assign(fertilityColor(ground.a));
          strength.assign(SOFT_SHADE);
        });
    });
    const ice = smoothstep(u.melted, u.melted.add(ICE_EDGE), field.a);
    base.assign(mix(base, linear(MAP_STYLE.ice), ice));

    const pol = MAP_STYLE.political;
    const border = float(0).toVar();
    const halo = float(0).toVar();
    const borderColor = vec3(0).toVar();
    If(isMode('political'), () => {
      const owner = vote(owners, dx, dz);
      const fill = colorOf(owner.top).toVar();
      const owned = step(0.5, owner.top);
      base.assign(mix(base, fill, owned.mul(u.fillOpacity)));
      // Del lado sin dueño, la línea lleva el tono del vecino.
      borderColor.assign(
        select(owner.top.greaterThan(0.5), fill, colorOf(max(owner.other, 0))).mul(
          pol.borderDarken,
        ),
      );
      border.assign(line(owner.distance, u.politicalBorderPx.mul(0.5)).mul(pol.borderOpacity));
      halo.assign(
        float(1)
          .sub(smoothstep(0.3 * pol.halo.px, 0.85 * pol.halo.px, owner.distance.div(u.dpr)))
          .mul(pol.halo.opacity),
      );
    });
    const provinceLine = float(0).toVar();
    const picked = float(0).toVar();
    If(u.provinceBorderAlpha.greaterThan(0).or(u.selected.greaterThan(0)), () => {
      const province = vote(provinces, dx, dz);
      provinceLine.assign(
        line(province.distance, MAP_STYLE.provinceBorder.px.near / 2).mul(u.provinceBorderAlpha),
      );
      picked.assign(select(province.top.equal(u.selected).and(u.selected.greaterThan(0)), 1, 0));
    });

    // La ladera en sombra tiende al violeta; la que mira al sol se aclara.
    const dark = float(1).sub(shade.clamp(0, 1)).mul(strength);
    const landLit = mix(base, linear(MAP_STYLE.reliefShadow), dark).add(
      base.mul(max(shade.sub(1), 0)).mul(strength),
    );

    // Agua por profundidad, más clara junto a la costa; el lago tiene su color.
    const depth = sqrt(aboveSea.negate().div(MAX_DEPTH_M).clamp(0, 1));
    const shelf = MAP_STYLE.shelf;
    const shelfReach = u.dpr.mul(shelf.px);
    const ocean = mix(
      mix(linear(MAP_STYLE.water.shallow), linear(MAP_STYLE.water.deep), depth),
      linear(shelf.color),
      float(1)
        .sub(smoothstep(0, shelfReach, toSea.negate()))
        .mul(shelf.opacity),
    );
    const water = mix(ocean, linear(MAP_STYLE.water.lake), inLake.mul(onShore));

    const color = mix(water, landLit, land).toVar();
    const g = MAP_STYLE.graticule;
    const meridian = isoLine(xz.x.div((W * g.degrees) / 360), g.px);
    const parallel = isoLine(xz.y.div((H * g.degrees) / 180), g.px);
    color.assign(mix(color, linear(g.color), max(meridian, parallel).mul(g.opacity)));
    color.assign(mix(color, linear(MAP_STYLE.provinceBorder.color), provinceLine.mul(land)));
    color.assign(mix(color, linear(pol.halo.color), halo.mul(land)));
    color.assign(mix(color, borderColor, border.mul(land)));

    const k = MAP_STYLE.coast;
    const coast = max(line(abs(toSea), k.px / 2), line(abs(toLake), k.px / 2).mul(onShore));
    color.assign(mix(color, linear(k.color), coast.mul(k.opacity)));
    const sel = MAP_STYLE.selection;
    return mix(color, linear(sel.color), picked.mul(sel.opacity).mul(land));
  })();
  return material;
}

/** Cintas de río: ancho en px por caudal (con tope en celdas), sobre el relieve. */
export function riverMaterial(tx: MapTextures, u: MapUniforms): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  const offset = attribute<'vec2'>('riverOffset', 'vec2');
  const t = attribute<'float'>('riverFlowT', 'float');
  const center = modelWorldMatrix.mul(vec4(positionLocal.x, 0, positionLocal.z, 1)).xz;
  const dist = length(cameraPosition.sub(vec3(center.x, 0, center.y)));
  const halfPx = mix(float(RIVERS.minWidthPx), float(RIVERS.maxWidthPx), t).mul(0.5);
  const halfWidth = min(halfPx.mul(dist).mul(u.pxScale), RIVERS.maxWidthCells / 2).mul(
    step(u.riverMinT, t),
  );
  const d = offset.mul(halfWidth);
  const y = surfaceHeight(tx, u, center.add(d))
    .add(RIVERS.liftCells)
    .add(dist.mul(RIVER_LIFT_PER_DISTANCE));
  material.positionNode = vec3(positionLocal.x.add(d.x), y, positionLocal.z.add(d.y));
  material.colorNode = linear(MAP_STYLE.water.river);
  // El cauce termina en la costa del año mostrado.
  const shore = texture(tx.relief, uvOf(positionWorld.xz, tx.cols, tx.rows)).b;
  material.maskNode = shore.greaterThanEqual(u.shoreLevel);
  // El sentido de los triángulos depende del lado de la cinta: se dibujan las dos caras.
  material.side = DoubleSide;
  return material;
}

/** Aire alrededor del símbolo dentro de su cuadrado (px): lugar para el suavizado del borde. */
const SYMBOL_MARGIN_PX = 1;
/** Medio lado del cuadrado de una batalla (px). */
const BATTLE_HALF_PX = 8;

/**
 * Símbolos instanciados: `place` = (x, z, rango, opacidad) y `radii` = (core, inner, ring, outer)
 * en px (`markers.ts`). Cada uno es un cuadrado de cara a la pantalla y de tamaño fijo; la figura
 * se calcula por distancia, así que es nítida a cualquier densidad de píxeles. La X se lleva a la
 * copia más cercana a la cámara (wrap E-O).
 */
export function markerMaterial(
  shape: 'settlement' | 'battle',
  tx: MapTextures,
  u: MapUniforms,
  places: InstancedBufferAttribute,
  radii: InstancedBufferAttribute,
): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  // Es tinta sobre el mapa, no un objeto del terreno: el relieve no la corta.
  material.transparent = true;
  material.depthTest = false;
  material.depthWrite = false;
  const W = tx.cols;
  const place = instancedBufferAttribute(places) as unknown as Node<'vec4'>;
  const r = instancedBufferAttribute(radii) as unknown as Node<'vec4'>;
  const battle = shape === 'battle';

  const x = place.x.add(round(u.cameraX.sub(place.x).div(W)).mul(W));
  const z = place.y;
  const center = vec3(x, surfaceHeight(tx, u, vec2(x, z)), z);
  // Celdas por px a la profundidad del símbolo: el tamaño en pantalla no cambia con el zoom.
  const cells = cameraViewMatrix.mul(vec4(center, 1)).z.negate().mul(u.pxScale);
  const halfPx = battle ? float(BATTLE_HALF_PX) : r.w.add(SYMBOL_MARGIN_PX);
  const visible = battle ? float(1) : step(u.settlementMinLevel, place.z);
  const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
  const up = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  const half = halfPx.mul(cells).mul(visible);
  const lift = cells.mul(battle ? BATTLES.offsetPx : 0);
  material.positionNode = center
    .add(right.mul(positionLocal.x.mul(half)))
    .add(up.mul(positionLocal.y.mul(half).add(lift)));

  // Fragmento: px desde el centro, con Y hacia abajo como en el SVG.
  const p = uv().sub(0.5).mul(2).mul(halfPx).mul(vec2(1, -1));
  /** 1 adentro de `radius`, con un px de transición. */
  const inside = (d: FloatNode, radius: FloatNode) =>
    radius
      .sub(d)
      .div(max(fwidth(d), MIN_FWIDTH))
      .add(0.5)
      .clamp(0, 1);
  const halo = linear(MAP_STYLE.symbol.halo);
  if (battle) {
    const q = vec2(abs(p.x), p.y);
    const segment = ([x0, y0, x1, y1]: (typeof BATTLE_SEGMENTS)[number]): FloatNode => {
      const a = vec2(x0, y0);
      const ab = vec2(x1 - x0, y1 - y0);
      const t = dot(q.sub(a), ab)
        .div((x1 - x0) ** 2 + (y1 - y0) ** 2)
        .clamp(0, 1);
      return length(q.sub(a).sub(ab.mul(t)));
    };
    const [s0, s1, s2] = BATTLE_SEGMENTS;
    const d = min(min(segment(s0), segment(s1)), segment(s2));
    const ink = BATTLE_STROKE.ink / 2;
    material.colorNode = mix(halo, linear(MAP_STYLE.symbol.battle), inside(d, float(ink)));
    material.opacityNode = inside(d, float(ink + BATTLE_STROKE.halo)).mul(place.w);
  } else {
    const square = step(CAPITAL_RANK - 0.5, place.z);
    const d = mix(length(p), max(abs(p.x), abs(p.y)), square);
    // Tinta en el núcleo y en el anillo; blanco entre los dos y en el filete.
    const ink = max(
      inside(d, r.x).mul(step(MIN_FWIDTH, r.x)),
      inside(d, r.z).mul(float(1).sub(inside(d, r.y).mul(step(MIN_FWIDTH, r.z.sub(r.y))))),
    );
    material.colorNode = mix(halo, linear(MAP_STYLE.symbol.ink), ink);
    material.opacityNode = inside(d, r.w).mul(place.w);
  }
  return material;
}
