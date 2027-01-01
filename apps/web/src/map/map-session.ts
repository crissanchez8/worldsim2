// Arranque del mapa fuera de React: pide el mundo al Worker de worldgen y, EN PARALELO, inicializa
// el renderer (con la caché de shaders fría, el init de WebGPU puede tardar segundos); después arma
// la `MapView`. React solo muestra el estado (textos por i18n).
import { NO_LEVEL, type VisualFrame } from '@ws/history';
import { SIM_DEFAULTS } from '@ws/sim';
import {
  seaLevelAt,
  type WorldgenStage,
  type WorldProblem,
  WorldRejected,
  type WorldStatic,
} from '@ws/worldgen';
import {
  createWorldgenClient,
  type WorldgenClient,
  type WorldgenResult,
} from '../worker/worldgen-client';
import { type ColorMode, isSubmerged, markSubmerged, provinceColors } from './colors';
import type { Point } from '../labels/geometry';
import { LabelLayer } from '../labels/label-layer';
import { follow, type LabelNames } from '../labels/layout';
import { buildMapData } from './map-data';
import { createRenderer, type Backend, type MapPick, MapView } from './map-view';
import type { BattleMarker, SettlementMarker } from './markers';
import type { MapParams } from './params';
import { createReport, type MapReport } from './report';
import { RiverCourses } from './rivers';

/** Batalla reciente a la fecha mostrada (`recentBattles`). */
export interface RecentBattle {
  readonly province: number;
  /** 1 = de este año, 0 = por salir del mapa. */
  readonly recency: number;
}

export interface MapReady {
  readonly backend: Backend;
  readonly forcedWebGL2: boolean;
  readonly world: WorldStatic;
  /** Del inicio de la navegación al primer cuadro del mapa (ms). */
  readonly firstFrameAt: number;
}

export interface MapSessionCallbacks {
  onProgress(stage: WorldgenStage, index: number, total: number): void;
  /** El mundo existe (generado o dado), antes de que el mapa esté listo: la simulación puede arrancar. */
  onWorld(world: WorldStatic): void;
  onReady(ready: MapReady): void;
  /**
   * Falló el mundo o el mapa (si `onWorld` ya llegó, lo que falló es el mapa). Con `problem`, no es
   * una falla: el motor rechazó el planeta.
   */
  onError(message: string, problem?: WorldProblem): void;
  onHover(pick: MapPick | null, clientX: number, clientY: number): void;
  onSelect(province: number): void;
}

/** Asa de las capturas de la galería (`window.__mapDebug`): proyecta puntos del mundo a la pantalla. */
export interface MapDebug {
  project(x: number, z: number): readonly [number, number] | null;
  /** Asiento de una provincia (celdas). */
  seat(province: number): readonly [number, number];
  /** Los rótulos puestos: qué nombran (`polity:3`), el texto, el cuerpo y dónde están (px). */
  labels(): readonly {
    readonly id: string;
    readonly text: string;
    readonly size: number;
    readonly path: readonly Point[];
  }[];
}

declare global {
  interface Window {
    __mapDebug?: MapDebug;
  }
}

export class MapSession {
  readonly report: MapReport = createReport();
  private view: MapView | null = null;
  private labels: LabelLayer | null = null;
  private names: LabelNames | null = null;
  private world: WorldStatic | null = null;
  private colorMode: ColorMode;
  private markers: boolean;
  /** Slot político por provincia del último marco mostrado (relleno político). */
  private political: Uint8Array | undefined;
  /** Último marco pedido (se dibuja cuando el mapa termina de prepararse). */
  private lastFrame: VisualFrame | null = null;
  private battles: readonly RecentBattle[] = [];
  /** Año mostrado: hasta el primer marco, el del inicio de la historia. */
  private year: number = SIM_DEFAULTS.startYear;
  /** Provincias bajo el mar en la última tabla de colores (count; −1 = sin tabla todavía). */
  private submerged = -1;
  private visible = true;
  private disposed = false;
  private readonly cleanups: (() => void)[] = [];

  /** `world`: un mundo ya generado (p. ej. en "Crear"); si no viene, se genera en su Worker. */
  constructor(
    container: HTMLElement,
    params: MapParams,
    callbacks: MapSessionCallbacks,
    world?: WorldStatic,
  ) {
    window.__map = this.report;
    this.colorMode = params.colors;
    this.markers = params.markers;
    this.report.antialias = params.antialias;
    void this.run(container, params, callbacks, world).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      this.report.error = message;
      if (!this.disposed) {
        callbacks.onError(message, error instanceof WorldRejected ? error.problem : undefined);
      }
      // Fallo manejado: la UI lo muestra y la simulación sigue (P1.6). Aviso, no error de consola.
      console.warn('[map]', error);
    });
  }

  private async run(
    container: HTMLElement,
    params: MapParams,
    cb: MapSessionCallbacks,
    given: WorldStatic | undefined,
  ): Promise<void> {
    let client: WorldgenClient | null = null;
    let worldPromise: Promise<WorldgenResult>;
    if (given) {
      worldPromise = Promise.resolve({ world: given, generateMs: 0, transferMs: 0, wallMs: 0 });
    } else {
      const c = createWorldgenClient();
      client = c;
      worldPromise = c.generate(params.world, (stage, index, total) => {
        if (!this.disposed) cb.onProgress(stage, index, total);
      });
    }
    this.cleanups.push(() => {
      client?.dispose();
    });
    // La simulación no espera al mapa: sin WebGL (o con WebGL por software) igual hay historia.
    worldPromise.then(
      (r) => {
        if (!this.disposed) cb.onWorld(r.world);
      },
      () => undefined,
    );
    const rendererPromise = createRenderer(params.backend, params.antialias);
    // Si el mundo falla, el renderer igual se libera.
    const [handleResult, worldResult] = await Promise.allSettled([rendererPromise, worldPromise]);
    client?.dispose();
    if (
      handleResult.status === 'fulfilled' &&
      (this.disposed || worldResult.status === 'rejected')
    ) {
      void handleResult.value.renderer.dispose();
    }
    if (this.disposed) return;
    // Primero el mundo: sin él no hay nada que mostrar, aunque también haya fallado el mapa.
    if (worldResult.status === 'rejected') throw worldResult.reason;
    if (handleResult.status === 'rejected') throw handleResult.reason;
    const handle = handleResult.value;
    const generated = worldResult.value;
    const world = generated.world;
    this.world = world;

    const report = this.report;
    report.backend = handle.backend;
    report.forcedWebGL2 = handle.forced;
    report.world = {
      ...world.params,
      hash: world.hash,
      width: world.raster.width,
      height: world.raster.height,
      provinces: world.provinces.count,
    };
    report.load.rendererInitMs = handle.initMs;
    report.load.worldgenMs = generated.generateMs;
    report.load.worldgenWallMs = generated.wallMs;
    report.load.transferMs = generated.transferMs;

    const t0 = performance.now();
    const data = buildMapData(world, params.colors);
    const t1 = performance.now();
    const view = new MapView(container, handle, world, data, params, report);
    this.view = view;
    window.__mapDebug = {
      project: (x, z) => view.project(x, z),
      seat: (p) => [world.provinces.seatX[p] ?? 0, world.provinces.seatY[p] ?? 0],
      labels: () => {
        const ground = view.ground();
        return (this.labels?.labels ?? []).flatMap((label) => {
          const now = follow(label, ground);
          return now ? [{ id: label.id, text: now.text, size: now.size, path: now.path }] : [];
        });
      },
    };
    if (params.markers) {
      const layer = new LabelLayer(
        container,
        { world, courses: new RiverCourses(world) },
        report.canvas?.dpr ?? handle.renderer.getPixelRatio(),
      );
      layer.setNames(this.names);
      this.labels = layer;
      view.onFrame = (time) => {
        layer.frame(time, view);
      };
      this.cleanups.push(() => {
        layer.dispose();
      });
    }
    this.cleanups.push(() => {
      delete window.__mapDebug;
    });
    view.onHover = (pick, x, y) => {
      cb.onHover(pick, x, y);
    };
    view.onSelect = (province) => {
      cb.onSelect(province);
    };
    report.load.mapDataMs = t1 - t0;
    report.load.gpuBuildMs = performance.now() - t1;
    view.setMode(this.colorMode);
    this.applyYear(view, world);
    await view.start();
    if (this.isDisposed()) return;
    if (this.lastFrame) this.showFrame(this.lastFrame, this.year, this.political, this.battles);
    view.setPaused(!this.visible);
    cb.onReady({
      backend: handle.backend,
      forcedWebGL2: handle.forced,
      world,
      firstFrameAt: report.load.firstFrameAt,
    });
    if (params.tour) {
      const summary = await view.runTour(params.tourSeconds);
      console.info('[map] recorrido', summary, report);
    }
  }

  /** Nombres para los rótulos, en el idioma de la página. */
  setNames(names: LabelNames | null): void {
    this.names = names;
    this.labels?.setNames(names);
  }

  setColorMode(mode: ColorMode): void {
    this.colorMode = mode;
    this.view?.setMode(mode);
    if (this.view && this.world) {
      this.paint(this.view, this.world);
      this.applyYear(this.view, this.world);
    }
    if (this.lastFrame) this.showFrame(this.lastFrame, this.year, this.political, this.battles);
  }

  private paint(view: MapView, world: WorldStatic): void {
    const colors = provinceColors(this.colorMode, world.provinces.count, this.political);
    view.setProvinceColors(markSubmerged(colors, world.provinces.floodYear, this.year));
  }

  /** Mar, hielo y colores del año mostrado. Los que no son políticos cambian solo si algo se inundó. */
  private applyYear(view: MapView, world: WorldStatic): void {
    view.setYear(this.year);
    const { count, floodYear } = world.provinces;
    let submerged = 0;
    for (let p = 1; p <= count; p++) if (isSubmerged(floodYear, p, this.year)) submerged++;
    if (this.colorMode === 'political' || submerged !== this.submerged) this.paint(view, world);
    this.submerged = submerged;
    this.labels?.show({
      political: this.colorMode === 'political',
      seaLevel: seaLevelAt(this.year),
      frame: this.lastFrame,
    });
  }

  /** El mapa se ve o está tapado por una página (resumen, ficha): tapado no dibuja. */
  setVisible(visible: boolean): void {
    this.visible = visible;
    this.view?.setPaused(!visible);
  }

  /** Centra la cámara en una provincia (teletipo, inspector). */
  focus(province: number): void {
    const world = this.world;
    if (!world || province === 0) return;
    this.view?.focus(world.provinces.seatX[province] ?? 0, world.provinces.seatY[province] ?? 0);
  }

  /**
   * Muestra un año de la historia: el mar y el hielo de entonces, relleno político (el slot de cada provincia a esa fecha, de
   * `PoliticalTrack.slotsAt`), asentamientos con las capitales y batallas recientes.
   */
  showFrame(
    frame: VisualFrame,
    year: number,
    slots?: Uint8Array,
    battles: readonly RecentBattle[] = [],
  ): void {
    this.lastFrame = frame;
    this.year = year;
    this.battles = battles;
    this.political = slots;
    const view = this.view;
    const world = this.world;
    if (!view || !world) return;
    this.applyYear(view, world);
    if (!this.markers) return;
    const { seatX, seatY } = world.provinces;
    // En los modos físicos las ciudades solo ubican: ni capitales ni batallas.
    const political = this.colorMode === 'political';
    const capitals = new Set(political ? frame.capitals.values() : []);
    const settlements: SettlementMarker[] = [];
    for (let p = 1; p < frame.level.length; p++) {
      const level = frame.level[p] ?? NO_LEVEL;
      if (level === NO_LEVEL) continue;
      settlements.push({
        x: seatX[p] ?? 0,
        y: seatY[p] ?? 0,
        level,
        capital: capitals.has(p),
      });
    }
    view.setSettlements(settlements);
    view.setBattles(
      (political ? battles : []).map((b): BattleMarker => ({
        x: seatX[b.province] ?? 0,
        y: seatY[b.province] ?? 0,
        recency: b.recency,
      })),
    );
  }

  /** Se consulta después de cada `await` (el estado puede cambiar mientras tanto). */
  private isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const cleanup of this.cleanups) cleanup();
    this.view?.dispose();
    this.view = null;
  }
}
