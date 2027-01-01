import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_FOV_RAD, cameraLimits, cameraPosition, normalizePose } from './camera';
import { Ground } from './ground';

const W = 256;
const H = 128;
/** Una sierra suave de 3.000 m que cruza la costura. */
const elevation = Float32Array.from({ length: W * H }, (_, i) => {
  const x = i % W;
  const ridge = Math.cos((x / W) * 2 * Math.PI);
  return ridge > 0 ? 3000 * ridge : -500;
});
const VIEW = { width: 800, height: 500 };

function groundAt(x: number, distance: number, heightScale: number, z = 64): Ground {
  const limits = cameraLimits(W, H);
  const pose = { x, z, distance, pitch: 0, yaw: 0 };
  normalizePose(pose, limits);
  const camera = new PerspectiveCamera(
    (CAMERA_FOV_RAD * 180) / Math.PI,
    VIEW.width / VIEW.height,
    limits.near,
    limits.far,
  );
  const eye = cameraPosition(pose);
  camera.position.set(...eye);
  camera.lookAt(new Vector3(pose.x, 0, pose.z));
  camera.updateMatrixWorld();
  const toClip = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return new Ground({
    toClip: toClip.elements,
    fromClip: toClip.clone().invert().elements,
    eye,
    heightScale,
    ...VIEW,
    reach: limits.far,
    raster: { width: W, height: H, elevation },
  });
}

describe('el suelo visto desde la cámara', () => {
  it('ir de un px al suelo y volver da el mismo px, plano o con relieve', () => {
    for (const heightScale of [0, 0.0015]) {
      const ground = groundAt(128, 30, heightScale);
      for (const [x, y] of [
        [400, 250],
        [60, 120],
        [790, 480],
      ] as const) {
        const g = ground.at(x, y);
        if (!g) throw new Error('sin suelo');
        const back = ground.toScreen(g);
        expect(back?.x).toBeCloseTo(x, 3);
        expect(back?.y).toBeCloseTo(y, 3);
      }
    }
  });

  it('la altura es la del terreno, y el centro de la vista mira al objetivo', () => {
    const flat = groundAt(128, 30, 0).at(400, 250);
    expect(flat?.x).toBeCloseTo(128, 3);
    expect(flat?.z).toBeCloseTo(64, 3);
    const ground = groundAt(10, 30, 0.0015);
    const g = ground.at(400, 250);
    if (!g) throw new Error('sin suelo');
    expect(Math.abs(g.m - ground.elevation(g.x, g.z))).toBeLessThan(30);
    expect(ground.elevation(128, 64)).toBe(0);
  });

  it('cruza la costura: una celda del otro lado se ve en la copia cercana', () => {
    const ground = groundAt(2, 30, 0);
    const near = ground.toScreen({ x: W - 3, z: 64, m: 0 });
    const same = ground.toScreen({ x: -3, z: 64, m: 0 });
    expect(near?.x).toBeCloseTo(same?.x ?? 0, 6);
    expect(near?.x).toBeLessThan(400);
  });

  it('más allá de los polos no hay suelo', () => {
    const ground = groundAt(128, 75, 0, 10);
    expect(ground.at(400, 250)?.z).toBeCloseTo(10, 3);
    expect(ground.at(400, 0)).toBeNull();
  });
});
