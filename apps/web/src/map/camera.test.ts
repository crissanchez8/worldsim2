// Teclado del mapa: todo lo que hace la rueda se puede hacer con teclas (WCAG 2.1.1).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cameraLimits, type CameraPose, MapControls } from './camera';

const limits = cameraLimits(1024, 512);

function key(type: 'keydown' | 'keyup', code: string, value: string): void {
  window.dispatchEvent(Object.assign(new Event(type), { code, key: value }));
}

describe('MapControls · teclado', () => {
  let pose: CameraPose;
  let controls: MapControls;

  beforeEach(() => {
    // Los tests corren en Node: alcanza con destinos de eventos.
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('HTMLElement', vi.fn());
    const element = Object.assign(new EventTarget(), { clientHeight: 800 });
    const distance = (limits.minDistance + limits.maxDistance) / 2;
    pose = { x: 100, z: 100, distance, pitch: 1, yaw: 0 };
    controls = new MapControls(element as unknown as HTMLElement, pose, limits);
  });

  afterEach(() => {
    controls.dispose();
    vi.unstubAllGlobals();
  });

  it('+ acerca y − aleja, sin pasar los límites', () => {
    const start = pose.distance;
    key('keydown', 'Equal', '+');
    controls.update(100);
    expect(pose.distance).toBeLessThan(start);
    controls.update(60_000);
    expect(pose.distance).toBe(limits.minDistance);
    key('keyup', 'Equal', '+');
    key('keydown', 'Minus', '-');
    controls.update(60_000);
    expect(pose.distance).toBe(limits.maxDistance);
  });

  it('"+" con Shift no queda trabada si se suelta como "="', () => {
    key('keydown', 'Equal', '+');
    key('keyup', 'Equal', '=');
    const before = { ...pose };
    controls.update(100);
    expect(pose).toEqual(before);
  });
});
