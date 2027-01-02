/// <reference lib="webworker" />
// Worker que dibuja la génesis: junta los cuadros que manda el motor y devuelve imágenes.
import { flowT, smoothRiver } from '../map/rivers';
import { MAP } from '@ws/ui/tokens';
import type { GenesisAct, GenesisFrame } from './frames';
import { paintPlanet, type PlanetSoFar } from './paint';
import { createSchedule } from './schedule';

declare const self: DedicatedWorkerGlobalScope;

export type PaintRequest =
  | {
      readonly kind: 'start';
      /** Ancho de las imágenes (px reales) y px reales por px de la página. */
      readonly width: number;
      readonly dpr: number;
      /** Menos movimiento: solo el resultado de cada etapa. */
      readonly still: boolean;
    }
  | { readonly kind: 'frame'; readonly frame: GenesisFrame };

export interface PaintResponse {
  /** Número de cuadro, desde 1. */
  readonly id: number;
  readonly act: GenesisAct | 'ocean';
  readonly image: ImageBitmap;
  /** Provincias sobre el mar (count), cuando ya se sabe. */
  readonly provinces: number | null;
}

/** Grosor de los ríos (px) según el caudal, y caudales de los extremos (m3_per_s). */
const RIVER_PX = { min: 0.5, max: 1.8, from: 50, to: 150_000 } as const;
const RIVER_SMOOTHING = 2;
/** Actos con ríos dibujados. */
const WITH_RIVERS: ReadonlySet<GenesisAct | 'ocean'> = new Set([
  'rivers',
  'biomes',
  'soils',
  'provinces',
] as const);

let setup = { width: 1024, dpr: 1, still: false };
let planet: PlanetSoFar = {};
let canvas: OffscreenCanvas | null = null;
let shown = 0;

function drawRivers(ctx: OffscreenCanvasRenderingContext2D): void {
  const { rivers, riverWidth } = planet;
  if (!rivers || !riverWidth) return;
  const scale = setup.width / riverWidth;
  ctx.strokeStyle = MAP.water.river;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const river of rivers) {
    const { x, z, flow } = smoothRiver(river, RIVER_SMOOTHING);
    for (const shift of [-setup.width, 0, setup.width]) {
      for (let k = 1; k < x.length; k++) {
        const t = flowT(flow[k] ?? 0, RIVER_PX.from, RIVER_PX.to);
        ctx.lineWidth = (RIVER_PX.min + (RIVER_PX.max - RIVER_PX.min) * t) * setup.dpr;
        ctx.beginPath();
        ctx.moveTo(((x[k - 1] ?? 0) + 0.5) * scale + shift, ((z[k - 1] ?? 0) + 0.5) * scale);
        ctx.lineTo(((x[k] ?? 0) + 0.5) * scale + shift, ((z[k] ?? 0) + 0.5) * scale);
        ctx.stroke();
      }
    }
  }
}

function show(act: GenesisAct | 'ocean'): void {
  canvas ??= new OffscreenCanvas(setup.width, setup.width / 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('génesis: sin canvas 2D');
  const picture = paintPlanet(planet, act, setup.width, setup.dpr);
  ctx.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  if (WITH_RIVERS.has(act)) drawRivers(ctx);
  const image = canvas.transferToImageBitmap();
  const response: PaintResponse = { id: ++shown, act, image, provinces: planet.count ?? null };
  self.postMessage(response, [image]);
}

const offer = createSchedule(show, {
  now: () => performance.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => {
      clearTimeout(timer);
    };
  },
});

self.onmessage = (event: MessageEvent<PaintRequest>) => {
  const message = event.data;
  if (message.kind === 'start') {
    setup = message;
    show('ocean');
    return;
  }
  const { act, still, ...fields } = message.frame;
  planet = { ...planet, ...fields };
  if (still || !setup.still) offer(act);
};
