import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
  WebGLRenderTarget,
  PMREMGenerator,
} from 'three';
import { disposeTree } from './dispose';

/**
 * Small studio used only to bake reflections: a bright mullioned window on the left, a cool ceiling
 * panel, a warm lamp bounce on the right and a warm wooden floor. Rendered once into a PMREM cube,
 * then discarded. Reflections on aluminium and glass pick these shapes up.
 */
export function bakeStudioEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
  const env = new Scene();
  const mat = (r: number, g: number, b: number, side?: typeof BackSide) =>
    new MeshBasicMaterial({ color: new Color(r, g, b), ...(side !== undefined ? { side } : {}), toneMapped: false });

  env.add(new Mesh(new BoxGeometry(12, 6, 12), mat(0.16, 0.15, 0.14, BackSide)));

  const windowPane = (z: number) => {
    const m = new Mesh(new PlaneGeometry(1.35, 2.4), mat(9, 8.4, 7.4));
    m.position.set(-5.9, 2.2, z);
    m.rotation.y = Math.PI / 2;
    env.add(m);
  };
  windowPane(-1.1);
  windowPane(1.1);

  const ceiling = new Mesh(new PlaneGeometry(5, 3), mat(2.2, 2.3, 2.5));
  ceiling.position.set(0, 2.95, 0.5);
  ceiling.rotation.x = Math.PI / 2;
  env.add(ceiling);

  const bounce = new Mesh(new PlaneGeometry(2.2, 1.6), mat(1.7, 1.05, 0.55));
  bounce.position.set(5.9, 1.4, -0.5);
  bounce.rotation.y = -Math.PI / 2;
  env.add(bounce);

  const front = new Mesh(new PlaneGeometry(4, 2), mat(0.55, 0.55, 0.58));
  front.position.set(0, 1.2, 5.9);
  front.rotation.y = Math.PI;
  env.add(front);

  const floor = new Mesh(new PlaneGeometry(12, 12), mat(0.28, 0.18, 0.11));
  floor.position.y = -2.9;
  floor.rotation.x = -Math.PI / 2;
  env.add(floor);

  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.03);
  pmrem.dispose();
  disposeTree(env);
  return target;
}
