// Tectónica v2 (P3.1): junta placas y corteza en un relieve en metros. Cada tipo de borde deja su
// perfil (cordillera, altiplano, fosa, arco de islas, rift); se siembra a lo largo del borde y se
// desenfoca con el ancho del perfil, así una cordillera cambia de altura y de ancho sin costuras.
import type { MapTypes } from '@ws/content';
import { math, rng } from '@ws/core';
import { PLANET, TECTONICS } from './config';
import { coastDistance, type Continent, createContinents } from './crust';
import { distanceTo, gaussianBlur, nearestSource, sample, splat } from './field';
import { createPerm, cylinderColumns, fbmField, ridged3 } from './noise';
import { assignPlates, type BoundarySite, boundarySites, createPlates, type Plate } from './plates';
import type { Grid } from './raster';

type MapType = (typeof MapTypes.rows)[number];

/**
 * Campos de la tectónica que el mundo final no guarda (`ws geo` mide con ellos dónde están las
 * cordilleras; la génesis animada los dibuja). Uno por celda de `grid`.
 */
export interface TectonicFields {
  readonly grid: Grid;
  /** Placa de cada celda (índice). */
  readonly plate: Uint8Array;
  /** Distancia al borde de placa más cercano (km). */
  readonly boundaryKm: Float32Array;
  /** Convergencia en ese borde (cm_per_year; > 0 chocan, < 0 se separan). */
  readonly convergence: Float32Array;
}

export interface Tectonics {
  readonly fields: TectonicFields;
  /** Relieve inicial (m; 0 = nivel del mar), antes de la erosión. */
  readonly elevation: Float64Array;
  /** Levantamiento activo (m): dónde y cuánto crecen las montañas. */
  readonly uplift: Float64Array;
  /** Hundimiento de los rifts (m, ≤ 0). */
  readonly rift: Float64Array;
  /** Actividad volcánica y sísmica (fraction). */
  readonly volcanism: Float32Array;
  readonly seismicity: Float32Array;
  /** De qué está hecho el suelo (fraction): cordillera joven, cordillera vieja, cuenca de sedimento. */
  readonly orogen: Float32Array;
  readonly oldOrogen: Float32Array;
  readonly basin: Float32Array;
}

const SUB_SUTURE = 30;
const SUB_HOTSPOT = 31;
const SUB_WARP_X = 32;
const SUB_WARP_Y = 33;
const SUB_RIDGE = 34;
const SUB_SWELL = 35;
const SUB_SHELF = 36;
const SUB_ALONG = 37;
const SUB_ARC_GATE = 38;
const SUB_SHELF_EDGE = 39;

/** Capa de perfiles con un mismo ancho: se siembra por tramos y se desenfoca una vez. */
class Layer {
  readonly field: Float64Array;
  private readonly g: Grid;
  private readonly cellKm: number;
  private readonly sigma: number;

  constructor(g: Grid, cellKm: number, sigmaKm: number) {
    this.g = g;
    this.cellKm = cellKm;
    this.field = new Float64Array(g.width * g.height);
    this.sigma = Math.max(1, sigmaKm / cellKm);
  }
  /** Una línea de tramos de `peak` metros da una cresta de `peak` metros. */
  line(xKm: number, yKm: number, km: number, peak: number): void {
    const w = peak * (km / this.cellKm) * this.sigma * Math.sqrt(math.TAU);
    splat(this.g, this.field, xKm / this.cellKm - 0.5, yKm / this.cellKm - 0.5, w);
  }
  /** Un punto de `peak` metros da un cono de `peak` metros. */
  point(xKm: number, yKm: number, peak: number): void {
    const w = peak * this.sigma * this.sigma * math.TAU;
    splat(this.g, this.field, xKm / this.cellKm - 0.5, yKm / this.cellKm - 0.5, w);
  }
  done(): Float64Array {
    gaussianBlur(this.g, this.field, this.sigma);
    return this.field;
  }
}

/** Corteza bajo un punto (km): continental si está dentro del continente. */
function continentalAt(g: Grid, cellKm: number, coast: Float32Array, x: number, y: number) {
  return sample(g, coast, x / cellKm - 0.5, y / cellKm - 0.5) > 0;
}

interface Layers {
  readonly belt: Layer;
  readonly plateau: Layer;
  readonly arc: Layer;
  readonly trench: Layer;
  readonly rift: Layer;
  readonly shoulder: Layer;
  readonly active: Layer;
  readonly volcanic: Layer;
  readonly seismic: Layer;
}

/** Siembra el perfil de un tramo de borde según qué corteza hay a cada lado y cómo se mueven. */
function plantSite(s: BoundarySite, layers: Layers, isLand: (x: number, y: number) => boolean) {
  const T = TECTONICS;
  const reach = T.crustSampleKm;
  const landA = isLand(s.x - s.nx * reach, s.y - s.ny * reach);
  const landB = isLand(s.x + s.nx * reach, s.y + s.ny * reach);
  const rate = Math.min(T.rateMax, Math.abs(s.convergence) / T.rateReference);
  const q = Math.sqrt(rate);
  layers.seismic.line(s.x, s.y, s.km, Math.min(1, rate + s.shear / T.rateReference));
  if (s.convergence <= 0) {
    if (landA && landB) {
      layers.rift.line(s.x, s.y, s.km, -T.riftM * q);
      layers.shoulder.line(s.x, s.y, s.km, T.riftShoulderM * q);
      layers.volcanic.line(s.x, s.y, s.km, T.riftVolcanism * q);
    }
    return;
  }
  // Lado que queda arriba: el continental; entre iguales, el de índice menor.
  const over = landA === landB ? (s.a < s.b ? -1 : 1) : landA ? -1 : 1;
  const at = (km: number): [number, number] => [s.x + s.nx * over * km, s.y + s.ny * over * km];
  if (landA && landB) {
    layers.belt.line(...at(0), s.km, T.collisionM * q);
    layers.plateau.line(...at(T.collisionPlateauKm), s.km, T.collisionPlateauM * q);
    return;
  }
  layers.trench.line(...at(-T.trenchOffsetKm), s.km, -T.trenchM * q);
  if (landA || landB) {
    layers.belt.line(...at(T.cordilleraOffsetKm), s.km, T.cordilleraM * q);
    layers.plateau.line(...at(T.altiplanoOffsetKm), s.km, T.altiplanoM * q);
    layers.active.line(s.x, s.y, s.km, q);
    layers.volcanic.line(...at(T.cordilleraOffsetKm), s.km, q);
  } else {
    layers.arc.line(...at(T.arcOffsetKm), s.km, T.arcM * Math.min(1, q));
    layers.volcanic.line(...at(T.arcOffsetKm), s.km, q);
  }
}

/** Cordilleras viejas (Urales, Apalaches): una sutura curva por continente, ya gastada. */
function plantSutures(seed: number, continents: readonly Continent[], layer: Layer): void {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenPlates).sub(SUB_SUTURE);
  const T = TECTONICS;
  continents.forEach((c, k) => {
    if (c.radius < T.sutureMinRadiusKm) return;
    const d = stream.at(k, 0);
    let angle = d.range(0, math.TAU);
    const turn = d.range(-1, 1) * T.sutureTurn;
    const peak = d.range(T.sutureMinM, T.sutureMaxM);
    const side = d.range(-0.5, 0.5) * c.radius;
    const steps = Math.ceil((c.radius * T.sutureLength) / T.sutureStepKm);
    let x = c.x - math.sin(angle) * side - (math.cos(angle) * c.radius * T.sutureLength) / 2;
    let y = c.y + math.cos(angle) * side - (math.sin(angle) * c.radius * T.sutureLength) / 2;
    for (let s = 0; s < steps; s++) {
      const fade = math.sin((math.PI * (s + 0.5)) / steps);
      layer.line(x, y, T.sutureStepKm, peak * fade);
      angle += (turn * T.sutureStepKm) / c.radius;
      x += math.cos(angle) * T.sutureStepKm;
      y += math.sin(angle) * T.sutureStepKm;
    }
  });
}

/** Puntos calientes: la placa pasa por encima y deja una cadena de volcanes cada vez más gastados. */
function plantHotspots(
  seed: number,
  heightKm: number,
  plates: readonly Plate[],
  plateAt: (x: number, y: number) => number,
  isLand: (x: number, y: number) => boolean,
  cones: Layer,
  volcanic: Layer,
): void {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenPlates).sub(SUB_HOTSPOT);
  const T = TECTONICS;
  for (let k = 0; k < T.hotspots; k++) {
    const d = stream.at(k, 0);
    let x = d.range(0, PLANET.circumferenceKm);
    let y = d.range(T.hotspotMargin, 1 - T.hotspotMargin) * heightKm;
    const land = isLand(x, y);
    const p = plates[plateAt(x, y)];
    if (!p) continue;
    const speed = Math.max(1e-6, math.hypot(p.vx, p.vy));
    const steps = land ? 1 : Math.round(d.range(T.hotspotChainMin, T.hotspotChainMax));
    const reach = land ? T.hotspotLandM : T.hotspotSeaM;
    volcanic.point(x, y, 1);
    for (let s = 0; s < steps; s++) {
      const age = s / Math.max(1, steps);
      // Al llegar a un continente la cadena se corta: ahí no hay fondo de mar que levantar.
      if (s > 0 && isLand(x, y)) break;
      const peak = reach * d.range(T.hotspotPeakMin, 1) * (1 - T.hotspotFade * age);
      cones.point(x, y, peak);
      x += (p.vx / speed) * T.hotspotStepKm + d.range(-1, 1) * T.hotspotJitterKm;
      y += (p.vy / speed) * T.hotspotStepKm + d.range(-1, 1) * T.hotspotJitterKm;
      if (y < 0 || y > heightKm) break;
    }
  }
}

export function buildTectonics(
  seed: number,
  g: Grid,
  cellKm: number,
  type: MapType,
  landFraction: number,
): Tectonics {
  const T = TECTONICS;
  const { width, height } = g;
  const n = width * height;
  const heightKm = height * cellKm;
  const plates = createPlates(seed, type.plates, heightKm);
  const plate = assignPlates(seed, g, cellKm, plates);
  const sites = boundarySites(g, cellKm, plates, plate);
  const continents = createContinents(seed, type, plates, heightKm, landFraction);
  const coast = coastDistance(seed, g, cellKm, type, continents, landFraction);
  const isLand = (x: number, y: number) => continentalAt(g, cellKm, coast, x, y);

  const layer = (km: number) => new Layer(g, cellKm, km);
  const layers: Layers = {
    belt: layer(T.beltKm),
    plateau: layer(T.plateauKm),
    arc: layer(T.arcKm),
    trench: layer(T.trenchKm),
    rift: layer(T.riftKm),
    shoulder: layer(T.shoulderKm),
    active: layer(T.activeMarginKm),
    volcanic: layer(T.volcanismKm),
    seismic: layer(T.seismicityKm),
  };
  for (const s of sites) plantSite(s, layers, isLand);
  const sutures = layer(T.sutureKm);
  plantSutures(seed, continents, sutures);
  const cones = layer(T.hotspotKm);
  const plateAt = (x: number, y: number) => {
    const cx = ((Math.floor(x / cellKm) % width) + width) % width;
    return plate[math.clamp(Math.floor(y / cellKm), 0, height - 1) * width + cx] ?? 0;
  };
  const hotspots = layer(T.volcanismKm);
  plantHotspots(seed, heightKm, plates, plateAt, isLand, cones, hotspots);

  const belt = layers.belt.done();
  const plateau = layers.plateau.done();
  const old = sutures.done();
  const arc = layers.arc.done();
  const cone = cones.done();
  const trench = layers.trench.done();
  const rift = layers.rift.done();
  const shoulder = layers.shoulder.done();
  const active = layers.active.done();
  const volcanic = layers.volcanic.done();
  const hot = hotspots.done();
  const seismic = layers.seismic.done();
  // Al pie de una cordillera la corteza se hunde y junta sedimento: ahí quedan el carbón y la sal.
  const foreland = Float64Array.from(belt, (v, i) => v + (old[i] ?? 0));
  gaussianBlur(g, foreland, T.forelandKm / cellKm);

  // Edad del fondo oceánico: distancia a la dorsal más cercana (borde que se separa).
  const siteCell = (s: BoundarySite) => {
    const cx = Math.floor(s.x / cellKm) % width;
    return Math.min(height - 1, Math.floor(s.y / cellKm)) * width + cx;
  };
  const spreading = new Uint8Array(n);
  const boundary = new Uint8Array(n);
  const siteConvergence = new Float32Array(n);
  for (const s of sites) {
    const i = siteCell(s);
    boundary[i] = 1;
    siteConvergence[i] = s.convergence;
    if (s.convergence < -T.ridgeMinRate) spreading[i] = 1;
  }
  const ridgeCells = distanceTo(g, (i) => spreading[i] === 1);

  const noise = rng.createRng(seed).stream(rng.Streams.worldgenNoise);
  const perm = (sub: number) => createPerm(noise.sub(sub).at(0, 0));
  const field = (sub: number, km: number, octaves: number, coarse: number) =>
    fbmField(perm(sub), g, km / cellKm, octaves, 0.5, coarse);
  const warpX = field(SUB_WARP_X, T.reliefWarpWavelengthKm, 4, 2);
  const warpY = field(SUB_WARP_Y, T.reliefWarpWavelengthKm, 4, 2);
  const swells = field(SUB_SWELL, T.swellWavelengthKm, T.swellOctaves, 2);
  const shelves = field(SUB_SHELF, T.shelfWavelengthKm, 4, 4);
  const ragged = field(SUB_SHELF_EDGE, T.shelfRaggedWavelengthKm, 3, 2);
  const alongs = field(SUB_ALONG, T.alongWavelengthKm, 2, 4);
  const gates = field(SUB_ARC_GATE, T.arcGateWavelengthKm, 3, 4);
  const pr = perm(SUB_RIDGE);
  const { cx, cy } = cylinderColumns(width);
  const fr = cellKm / T.ridgeWavelengthKm;

  const base = new Float64Array(n);
  const uplift = new Float64Array(n);
  const orogen = new Float32Array(n);
  const oldOrogen = new Float32Array(n);
  const basin = new Float32Array(n);
  const volcanism = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const d = coast[i] ?? 0;
      // Se leen los perfiles en un punto corrido por ruido: las cordilleras no quedan paralelas al
      // borde como un tubo.
      const sx = x + (T.reliefWarpKm / cellKm) * (warpX[i] ?? 0);
      const sy = y + (T.reliefWarpKm / cellKm) * (warpY[i] ?? 0);
      const at = (f: Float64Array) => sample(g, f, sx, sy);
      const young = at(belt);
      const worn = at(old);
      const ranges = young + worn;
      const arcs = at(arc);
      let u = at(plateau);
      if (ranges + arcs > 1) {
        // Crestas y valles sobre la cordillera; el arco de islas asoma por tramos.
        const crest = ridged3(
          pr,
          (cx[x] ?? 0) * fr,
          (cy[x] ?? 0) * fr,
          y * fr,
          T.ridgeOctaves,
          0.5,
        );
        const gate = math.smoothstep(T.arcGateFrom, T.arcGateTo, gates[i] ?? 0);
        u += ranges * (1 - T.ridgeShare + 2 * T.ridgeShare * crest * crest);
        u *= Math.max(0, 1 + T.alongVariation * (alongs[i] ?? 0));
        u += arcs * gate * math.lerp(T.arcLow, T.arcHigh, crest);
      }
      let h: number;
      // Un volcán de mar abierto crece desde el fondo; sobre la plataforma le sobra altura.
      let volcano = cone[i] ?? 0;
      if (d > 0) {
        const swell = swells[i] ?? 0;
        const inland = 1 - math.exp(-d / T.platformScaleKm);
        const highland = T.highPlainM * math.smoothstep(T.highPlainFrom, T.highPlainTo, swell);
        const away = math.smoothstep(0, T.swellFromKm, d);
        h = T.coastM + T.platformM * inland + (T.swellM * swell + highland) * away;
      } else {
        const wide = math.smoothstep(T.shelfNoiseFrom, T.shelfNoiseTo, shelves[i] ?? 0);
        const passive = math.lerp(T.shelfMinKm, T.shelfMaxKm, wide);
        const shelf = math.lerp(passive, T.shelfActiveKm, math.clamp01(active[i] ?? 0));
        const age = Math.min(T.ageMaxKm, (ridgeCells[i] ?? 0) * cellKm);
        const floor = -(T.ridgeDepthM + T.subsidenceM * Math.sqrt(age / T.ageMaxKm));
        const out = Math.max(
          0,
          -d + T.shelfRaggedKm * (ragged[i] ?? 0) * math.smoothstep(0, T.shelfRaggedKm, -d),
        );
        const edge = -T.shelfEdgeM * (out < shelf ? out / shelf : 1);
        h = math.lerp(edge, floor, math.smoothstep(shelf, shelf + T.slopeKm, out));
        volcano *= math.clamp(-h / T.hotspotFloorM, T.hotspotShallow, 1);
      }
      uplift[i] = Math.max(0, u + at(shoulder) + volcano);
      // Los volcanes siguen a su cordillera; los de punto caliente, a su cono.
      volcanism[i] = math.clamp01(at(volcanic) + (hot[i] ?? 0));
      orogen[i] = math.clamp01((young + arcs) / T.orogenFullM);
      oldOrogen[i] = math.clamp01(worn / T.oldOrogenFullM);
      const mountain = Math.max(orogen[i] ?? 0, oldOrogen[i] ?? 0);
      const foot = math.smoothstep(0, T.forelandFullM, foreland[i] ?? 0) * (1 - mountain);
      const sag = math.smoothstep(T.sagFrom, T.sagTo, -(swells[i] ?? 0)) * (d > 0 ? 1 : T.sagShelf);
      basin[i] = Math.max(foot, sag * (1 - mountain));
      base[i] = h + at(trench) + at(rift);
    }
  }

  const elevation = new Float64Array(n);
  for (let i = 0; i < n; i++) elevation[i] = (base[i] ?? 0) + (uplift[i] ?? 0);

  const seismicity = Float32Array.from(seismic, (v) => math.clamp01(v));
  return {
    fields: boundaryFields(g, cellKm, plate, boundary, siteConvergence),
    elevation,
    uplift,
    rift,
    volcanism,
    seismicity,
    orogen,
    oldOrogen,
    basin,
  };
}

/** Distancia al borde más cercano y su convergencia (de la celda de borde más próxima). */
function boundaryFields(
  g: Grid,
  cellKm: number,
  plate: Uint8Array,
  boundary: Uint8Array,
  siteConvergence: Float32Array,
): TectonicFields {
  const { distance, source } = nearestSource(g, (i) => boundary[i] === 1);
  const convergence = new Float32Array(distance.length);
  for (let i = 0; i < distance.length; i++) {
    convergence[i] = siteConvergence[source[i] ?? 0] ?? 0;
    distance[i] = (distance[i] ?? 0) * cellKm;
  }
  return { grid: g, plate, boundaryKm: distance, convergence };
}
