// Texturas de GPU y materiales TSL del mapa (un solo código para WebGPU y WebGL2, ADR-006).
//
// Terreno: el vertex shader desplaza la grilla del chunk leyendo la altura en XZ de mundo; el
// fragment calcula normales por diferencias centrales (el detalle de luz no depende del LOD), el
// color de la tierra por elevación, el agua por profundidad (lagos aparte), el relleno por provincia y las
// fronteras (comparando el texel vecino a ~1,5 px: ids distintos = frontera de provincia, colores
// distintos = frontera política).
import {
  abs,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  dot,
  float,
  floor,
  fract,
  fwidth,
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
  RedFormat,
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
import { COLOR_TABLE_WIDTH } from './textures';

export function createMapUniforms() {
  return {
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
    /** Parte del deshielo que ya pasó (0–1). */
    melted: uniform(1),
  };
}
export type MapUniforms = ReturnType<typeof createMapUniforms>;

export interface MapTextures {
  /** RG16F lineal: elevación (m), máscara de lago. Repite en U (wrap E-O). */
  readonly height: DataTexture;
  /** RG8 NEAREST: id de provincia de 16 bits. */
  readonly ids: DataTexture;
  /** R8 lineal: cuánto tarda en irse el hielo de la glaciación (0 = nunca hubo). */
  readonly ice: DataTexture;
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
  format: typeof RGBAFormat | typeof RGFormat | typeof RedFormat,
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
    readonly height: Uint16Array;
    readonly ids: Uint8Array;
    readonly ice: Uint8Array;
    readonly colors: Uint8Array;
  },
): MapTextures {
  const tableHeight = texels.colors.length / 4 / COLOR_TABLE_WIDTH;
  return {
    height: dataTexture(texels.height, width, height, RGFormat, HalfFloatType, LinearFilter, true),
    ids: dataTexture(texels.ids, width, height, RGFormat, UnsignedByteType, NearestFilter, true),
    ice: dataTexture(texels.ice, width, height, RedFormat, UnsignedByteType, LinearFilter, true),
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
/**
 * Costa del mar: transición por elevación (m). La elevación es un campo continuo y su cruce por
 * cero filtrado da una costa suave; una máscara binaria filtrada deja escalones de una celda.
 */
const COAST_ELEVATION_M = [-20, 5] as const;
/** Borde del hielo: transición en unidades del deshielo (fraction). */
const ICE_EDGE = 0.05;
/** Orilla de los lagos: máscara de lago filtrada (fraction). */
const LAKE_SHORE = [0.35, 0.65] as const;
/** Diferencia de color (RGBA 0–1) desde la que dos provincias son de polities distintas. */
const COLOR_EPSILON = 0.002;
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
  const elev = texture(tx.height, uvOf(xz, tx.cols, tx.rows)).r;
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
 * Terreno: tierra hipsométrica con sombra de relieve, agua por profundidad, relleno por provincia,
 * fronteras (la política en el tono del relleno, con halo blanco), costa y retícula.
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

  const xz = positionWorld.xz;
  const at = uvOf(xz, W, H);
  const hs = texture(tx.height, at);
  const elev = hs.r;
  const lake = hs.g;
  /** Altura sobre el mar del año mostrado (m). */
  const aboveSea = elev.sub(u.seaLevel);
  const du = vec2(1 / W, 0);
  const dv = vec2(0, 1 / H);
  const h = (o: Vec2Node) => max(texture(tx.height, at.add(o)).r, 0).mul(u.shadeScale);
  const n = normalize(vec3(h(du.negate()).sub(h(du)), 2, h(dv.negate()).sub(h(dv))));
  const light = max(dot(n, vec3(SUN.x, SUN.y, SUN.z)), 0)
    .mul(LIGHT.sunIntensity)
    .add(LIGHT.ambient);
  // Luz relativa a la del llano: 1 = sin cambio, < 1 sombra, > 1 ladera al sol.
  const flatLight = Math.max(SUN.y, 0) * LIGHT.sunIntensity + LIGHT.ambient;
  const shade = light.div(flatLight);

  const land = smoothstep(COAST_ELEVATION_M[0], COAST_ELEVATION_M[1], aboveSea).mul(
    float(1).sub(smoothstep(LAKE_SHORE[0], LAKE_SHORE[1], lake)),
  );

  const [first, ...rest] = MAP_STYLE.land;
  let landBase: Node<'vec3'> = linear(first?.[1] ?? MAP_STYLE.sky);
  let from: number = first?.[0] ?? 0;
  for (const [m, color] of rest) {
    landBase = mix(landBase, linear(color), smoothstep(from, m, elev));
    from = m;
  }
  const ice = smoothstep(u.melted, u.melted.add(ICE_EDGE), texture(tx.ice, at).r);
  landBase = mix(landBase, linear(MAP_STYLE.ice), ice);

  // Agua por profundidad; lago donde la elevación filtrada es de tierra pero manda la máscara.
  const depth = sqrt(aboveSea.negate().div(MAX_DEPTH_M).clamp(0, 1));
  const ocean = mix(linear(MAP_STYLE.water.shallow), linear(MAP_STYLE.water.deep), depth);
  const water = mix(ocean, linear(MAP_STYLE.water.lake), step(0, aboveSea));

  // Provincias: id del texel (NEAREST) y su color en la tabla.
  const idAt = (p: Vec2Node): FloatNode => {
    const s = texture(tx.ids, p);
    return round(s.r.mul(255)).add(round(s.g.mul(255)).mul(256));
  };
  const colorOf = (id: FloatNode) =>
    texture(
      tx.colors,
      vec2(
        mod(id, COLOR_TABLE_WIDTH).add(0.5).div(COLOR_TABLE_WIDTH),
        floor(id.div(COLOR_TABLE_WIDTH)).add(0.5).div(tableHeight),
      ),
    );
  const isLand = (id: FloatNode) => step(0.5, id);
  /** 1 si la provincia es tierra a esta fecha (`SUBMERGED_RGBA` = bajo el mar). */
  const isDry = (id: FloatNode, col: Node<'vec4'>) =>
    isLand(id).mul(float(1).sub(step(0.5, col.r.sub(col.a))));
  const differs = (a: FloatNode, b: FloatNode) => step(0.5, abs(a.sub(b)));
  const pol = MAP_STYLE.political;
  const idC = idAt(at);
  const colC = colorOf(idC);
  /** Vecinos en diagonal a `px` píxeles: detecta bordes verticales y horizontales. */
  const edge = (px: FloatNode) => {
    const o = fwidth(xz).mul(px).div(vec2(W, H));
    const idA = idAt(at.add(o));
    const idB = idAt(at.sub(o));
    const colA = colorOf(idA);
    const colB = colorOf(idB);
    return {
      province: max(differs(idA, idC).mul(isLand(idA)), differs(idB, idC).mul(isLand(idB))).mul(
        isLand(idC),
      ),
      political: max(
        step(COLOR_EPSILON, length(colA.sub(colC))).mul(isDry(idA, colA)),
        step(COLOR_EPSILON, length(colB.sub(colC))).mul(isDry(idB, colB)),
      ).mul(isDry(idC, colC)),
    };
  };
  /** 1 si a `px` píxeles, en alguna de las 4 diagonales, hay otra polity (o ninguna). */
  const ring = (px: number): FloatNode => {
    const o = fwidth(xz).mul(px).div(vec2(W, H));
    const o2 = vec2(o.x, o.y.negate());
    const other = (p: Vec2Node) => {
      const id = idAt(at.add(p));
      const col = colorOf(id);
      return step(COLOR_EPSILON, length(col.sub(colC))).mul(isDry(id, col));
    };
    return max(max(other(o), other(o.negate())), max(other(o2), other(o2.negate()))).mul(
      isDry(idC, colC),
    );
  };

  const line = edge(u.politicalBorderPx.mul(0.5));
  const fill = decodeSrgb(colC.rgb);
  const landFilled = mix(landBase, fill, colC.a.mul(u.fillOpacity));
  // La ladera en sombra tiende al violeta; la que mira al sol se aclara.
  const landLit = mix(linear(MAP_STYLE.reliefShadow), landFilled, shade.clamp(0, 1)).add(
    landFilled.mul(max(shade.sub(1), 0)),
  );

  let color: Node<'vec3'> = mix(water, landLit, land);
  const g = MAP_STYLE.graticule;
  const meridian = isoLine(xz.x.div((W * g.degrees) / 360), g.px);
  const parallel = isoLine(xz.y.div((H * g.degrees) / 180), g.px);
  color = mix(color, linear(g.color), max(meridian, parallel).mul(g.opacity));
  color = mix(
    color,
    linear(MAP_STYLE.provinceBorder.color),
    line.province.mul(u.provinceBorderAlpha).mul(land),
  );
  color = mix(
    color,
    linear(pol.halo.color),
    ring(pol.halo.px).mul(float(1).sub(line.political)).mul(pol.halo.opacity).mul(land),
  );
  color = mix(color, fill.mul(pol.borderDarken), line.political.mul(pol.borderOpacity).mul(land));

  const k = MAP_STYLE.coast;
  const sea = float(1).sub(min(abs(aboveSea).div(max(fwidth(elev), MIN_FWIDTH).mul(k.px)), 1));
  const shore = float(1)
    .sub(min(abs(lake.sub(0.5)).div(max(fwidth(lake), MIN_FWIDTH).mul(k.px)), 1))
    .mul(step(0, aboveSea));
  color = mix(color, linear(k.color), max(sea, shore).mul(k.opacity));

  const selected = float(1).sub(differs(idC, u.selected)).mul(isLand(idC)).mul(land);
  const sel = MAP_STYLE.selection;
  material.colorNode = mix(color, linear(sel.color), selected.mul(sel.opacity));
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
  const elev = texture(tx.height, uvOf(positionWorld.xz, tx.cols, tx.rows)).r;
  material.maskNode = elev.greaterThanEqual(u.seaLevel);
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
