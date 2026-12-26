import {
  AdditiveBlending,
  BoxGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DeviceDisplay, DeviceKind } from './device';
import { Locale } from '../i18n/messages';
import { buildLamp, buildOutlet, buildPowerCable, buildMug, buildNotebook, buildPanel, buildSpeaker } from './desk-props';
import { disposeTree } from './dispose';
import { bakeStudioEnvironment } from './environment';
import { buildIphone } from './iphone';
import { buildLaptop } from './laptop';
import { buildPhoneStand } from './phone-stand';
import { QualitySettings } from './quality';
import { Steam } from './steam';
import { blobShadowTexture, wallMaps, windowLightTexture, wispTexture, woodDetailTexture, woodMaps } from './textures';

/**
 * Scene composition. Layout is data: edit PLACEMENT to move things around; add a prop by writing a
 * builder in desk-props.ts and one line in `buildDeskScene`. Metres; desk surface y = 0; +z faces the viewer.
 */
export const PLACEMENT = {
  laptop: { x: 0, z: 0.02, ry: 0 },
  lamp: { x: 0.34, z: -0.22, ry: 0 },
  notebook: { x: -0.27, z: 0.19, ry: 0.3 },
  mug: { x: 0.375, z: 0.135, ry: 0.42 },
  speaker: { x: -0.33, z: -0.2, ry: 0 },
  /** The iPhone's stand; the phone itself sits in the stand's cradle. */
  phone: { x: 0.252, z: 0.075, ry: -0.06 },
  wallZ: -0.5,
} as const;

/**
 * Angular Café print. The only supplied artwork is a 150 x 150 raster (assets/angular-cafe-logo-source-150.png);
 * these are Lanczos-resampled, edge-restored lossless WebP derivatives of it, NOT genuinely higher-resolution art.
 */
export const LOGO_URLS = { high: 'assets/angular-cafe-logo-4096.webp', other: 'assets/angular-cafe-logo-2048.webp' } as const;

export interface DeskScene {
  readonly scene: Scene;
  readonly devices: Record<DeviceKind, DeviceDisplay>;
  /** Everything that belongs to a device physically (the phone includes its stand). */
  readonly deviceGroups: Record<DeviceKind, Object3D>;
  readonly steam: Steam;
  /** World position of the steam emitter (for visibility tests). */
  readonly steamWorld: Vector3;
  /** Animates decorative hardware lighting (HomePod top). Cheap; called with the steam clock. */
  setTime(seconds: number): void;
  /** Loads the wallpaper for an idle laptop display (once). */
  showIdleWallpaper(): void;
  /** Printed key legends follow the UI language. */
  setLocale(locale: Locale): Promise<void>;
  setShadowSize(size: number): void;
  dispose(): void;
}

/** Artwork for a display that hosts no live screen (the MacBook in phone layouts). */
export const IDLE_WALLPAPER_URL = 'assets/wallpaper/landscape.webp';

/** Construction stages reported while the scene is built (weights live in core/load-progress.ts). */
export type SceneStage = 'environment' | 'surfaces' | 'room' | 'laptop' | 'phone' | 'props';

export class SceneBuildCancelled extends Error {}

/** Lets the browser paint (loading progress) between heavy stages; a timer keeps hidden tabs moving. */
export function paintBreak(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      setTimeout(resolve);
    };
    requestAnimationFrame(go);
    setTimeout(go, 120);
  });
}

/** Records a User Timing measure (visible in DevTools and read by the test harness). */
function timed<T>(name: string, fn: () => T): T {
  const t = performance.now();
  const r = fn();
  performance.measure(`desk:${name}`, { start: t, end: performance.now() });
  return r;
}

export interface DeskSceneHooks {
  /** An optional late asset arrived: redraw. */
  readonly onAssetReady: () => void;
  readonly onStage: (stage: SceneStage) => void;
  /** Checked between stages; true abandons (and frees) the half-built scene. */
  readonly cancelled: () => boolean;
}

export async function buildDeskScene(renderer: WebGLRenderer, quality: QualitySettings, hooks: DeskSceneHooks): Promise<DeskScene> {
  const scene = new Scene();
  scene.name = 'desk-scene';
  let disposed = false;
  const stage = async (name: SceneStage) => {
    hooks.onStage(name);
    await paintBreak();
    if (!hooks.cancelled()) return;
    disposed = true;
    disposeTree(scene);
    envTarget.dispose();
    throw new SceneBuildCancelled();
  };

  const envTarget: WebGLRenderTarget = timed('environment', () => bakeStudioEnvironment(renderer));
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.85;
  const blob = blobShadowTexture();
  const ctx = { blob };
  await stage('environment');
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // --- Lights: warm window key + cool sky fill + lamp. Reflections come from the baked studio. ----
  scene.add(new HemisphereLight(0xdfe6f5, 0x5a4330, 0.28));
  const sun = new DirectionalLight(0xffe9d2, 2.0);
  sun.name = 'window-light';
  sun.position.set(-1.5, 1.3, 1.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  const sc = sun.shadow.camera;
  sc.left = -1.0;
  sc.right = 1.0;
  sc.top = 1.0;
  sc.bottom = -1.0;
  sc.near = 0.3;
  sc.far = 4.5;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.003;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  const fill = new DirectionalLight(0xa9c0ff, 0.35);
  fill.name = 'cool-fill';
  fill.position.set(1.5, 0.8, 1.4);
  scene.add(fill);

  // --- Desk & wall ----------------------------------------------------------------------------
  const wood = timed('wood-maps', () => woodMaps(quality.tier === 'high' ? 2048 : 1280, aniso));
  const woodMat = new MeshStandardMaterial({
    name: 'desk-walnut',
    map: wood.map,
    roughnessMap: wood.roughnessMap,
    normalMap: wood.normalMap,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.7,
  });
  // Close-up detail: two tiled, grain-aligned micro-detail layers modulate albedo and roughness so inspection
  // zoom stays crisp past the resolution of the 2.6 m base maps (zero-mean, so overall colour is unchanged).
  const detail = timed('wood-detail', () => woodDetailTexture());
  woodMat.onBeforeCompile = (shader) => {
    shader.uniforms['tDetail'] = { value: detail };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tDetail;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dA = texture2D(tDetail, vMapUv * vec2(52.0, 52.0)).r;
        float dB = texture2D(tDetail, vMapUv * vec2(17.0, 29.0) + vec2(0.37, 0.61)).r;
        float detailV = (dA - 0.5) * 0.55 + (dB - 0.5) * 0.45;
        diffuseColor.rgb *= 1.0 + detailV * 0.5;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - detailV * 0.12, 0.2, 1.0);`,
      );
  };
  await stage('surfaces');
  // Elevated workstation: 40 mm walnut top with eased edges on a steel frame, standing on a real floor.
  const FLOOR_Y = -0.74;
  const desk = new Mesh(new RoundedBoxGeometry(2.6, 0.04, 1.0, 4, 0.008), woodMat);
  desk.name = 'desk';
  desk.position.set(0, -0.02, 0);
  desk.receiveShadow = true;
  desk.castShadow = true;
  scene.add(desk);
  const steel = new MeshStandardMaterial({ name: 'desk-steel', color: 0x1b1c1e, metalness: 0.75, roughness: 0.42, envMapIntensity: 0.9 });
  const frame = new Group();
  frame.name = 'desk-frame';
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.004), steel);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    frame.add(m);
  };
  const legH = -0.04 - FLOOR_Y;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(0.06, legH, 0.06, sx * 1.22, -0.04 - legH / 2, sz * 0.43);
  bar(2.5, 0.07, 0.03, 0, -0.075, 0.43); // front apron rail
  bar(2.5, 0.07, 0.03, 0, -0.075, -0.43); // rear rail
  for (const sx of [-1, 1]) bar(0.03, 0.07, 0.86, sx * 1.22, -0.075, 0); // side rails
  for (const sx of [-1, 1]) bar(0.05, 0.035, 0.96, sx * 1.22, FLOOR_Y + 0.0175, 0); // floor runners
  bar(2.4, 0.025, 0.04, 0, -0.45, -0.43); // rear stretcher
  scene.add(frame);
  const floor = new Mesh(new PlaneGeometry(8, 5), new MeshStandardMaterial({ name: 'floor', color: 0x57534d, roughness: 0.88, metalness: 0, envMapIntensity: 0.4 }));
  floor.name = 'floor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y, 0.6);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallTex = timed('wall', () => wallMaps());
  wallTex.map.wrapS = wallTex.map.wrapT = RepeatWrapping;
  wallTex.map.repeat.set(3, 2);
  wallTex.bumpMap.repeat.set(3, 2);
  const wall = new Mesh(
    new PlaneGeometry(7, 4),
    new MeshStandardMaterial({ name: 'wall', map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.6, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 }),
  );
  wall.name = 'wall';
  wall.position.set(0, 1.26, PLACEMENT.wallZ);
  wall.receiveShadow = true;
  scene.add(wall);

  const trim = new Mesh(new BoxGeometry(7, 0.06, 0.016), new MeshStandardMaterial({ name: 'baseboard', color: 0xe9e3d8, roughness: 0.6 }));
  trim.position.set(0, FLOOR_Y + 0.03, PLACEMENT.wallZ + 0.008);
  trim.receiveShadow = true;
  trim.castShadow = true;
  scene.add(trim);

  const patch = new Mesh(
    new PlaneGeometry(0.9, 0.9),
    new MeshBasicMaterial({ map: windowLightTexture(), color: 0xffd9a8, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  patch.name = 'window-light-patch';
  patch.position.set(-0.55, 0.62, PLACEMENT.wallZ + 0.003);
  scene.add(patch);

  for (const [x, seed] of [[-0.24, 3], [0.14, 9]] as const) {
    const panel = timed('panel', () => buildPanel(0.3, 0.38, seed));
    panel.position.set(x, 0.63, PLACEMENT.wallZ + 0.007);
    scene.add(panel);
  }

  await stage('room');

  // --- Objects ----------------------------------------------------------------------------------
  const objects = new Group();
  objects.name = 'desk-objects';
  scene.add(objects);
  const place = (o: Object3D, p: { x: number; z: number; ry: number }) => {
    o.position.set(p.x, 0, p.z);
    o.rotation.y = p.ry;
    objects.add(o);
  };

  const laptop = timed('laptop', () => buildLaptop());
  laptop.group.userData['device'] = 'laptop';
  place(laptop.group, PLACEMENT.laptop);
  const laptopShadow = new Mesh(
    new PlaneGeometry(0.5, 0.4),
    new MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, color: 0x000000 }),
  );
  laptopShadow.name = 'contact-shadow';
  laptopShadow.rotation.x = -Math.PI / 2;
  laptopShadow.position.set(0, 0.0003, PLACEMENT.laptop.z);
  scene.add(laptopShadow);

  await stage('laptop');

  const phone = timed('iphone', () => buildIphone());
  const stand = timed('phone-stand', () => buildPhoneStand());
  stand.group.userData['device'] = 'phone'; // the stand is part of the phone's click / zoom target
  stand.cradle.add(phone.group);
  place(stand.group, PLACEMENT.phone);
  const phoneShadow = new Mesh(new PlaneGeometry(0.15, 0.15), new MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, color: 0x000000 }));
  phoneShadow.rotation.x = -Math.PI / 2;
  phoneShadow.position.set(PLACEMENT.phone.x, 0.0003, PLACEMENT.phone.z);
  scene.add(phoneShadow);

  await stage('phone');

  const lamp = timed('lamp', () => buildLamp(ctx));
  lamp.group.scale.setScalar(1.12);
  place(lamp.group, PLACEMENT.lamp);
  // Power: outlet on the wall just above the desk, lead from the lamp foot along the desk and up to the plug.
  const outlet = buildOutlet();
  outlet.position.set(0.55, 0.16, PLACEMENT.wallZ);
  scene.add(outlet);
  const lampBack = new Vector3(PLACEMENT.lamp.x, 0.007, PLACEMENT.lamp.z - 0.057 * 1.12);
  scene.add(
    buildPowerCable([
      lampBack,
      new Vector3(lampBack.x + 0.012, 0.0024, lampBack.z - 0.03),
      new Vector3(0.40, 0.0024, -0.33),
      new Vector3(0.47, 0.0024, -0.385),
      new Vector3(0.54, 0.0024, -0.40),
      new Vector3(0.575, 0.03, -0.395),
      new Vector3(0.55, 0.1, -0.41),
      new Vector3(0.55, 0.15, -0.415),
      new Vector3(0.55, 0.16, -0.4425),
    ]),
  );
  place(timed('notebook', () => buildNotebook(ctx)), PLACEMENT.notebook);
  const speaker = buildSpeaker(ctx);
  place(speaker.group, PLACEMENT.speaker);

  const mug = buildMug(ctx);
  place(mug.group, PLACEMENT.mug);

  // Steam anchored to the coffee in world space (child of the mug group).
  const wisp = wispTexture();
  const steam = new Steam(wisp, quality.tier === 'low' ? 7 : 11);
  steam.mesh.position.copy(mug.steamOrigin);
  mug.group.add(steam.mesh);
  mug.group.updateWorldMatrix(true, true);
  const steamWorld = mug.steamOrigin.clone().applyMatrix4(mug.group.matrixWorld);

  // Cool, faint display glow onto the keyboard deck. No shadows.
  const glow = new PointLight(0xa8bfff, 0.03, 0.7, 2);
  glow.name = 'screen-glow';
  glow.position.set(0, 0.2, PLACEMENT.laptop.z + 0.16);
  scene.add(glow);

  // Supplied Angular Café artwork. Load is cancelled by `disposed`; failure leaves the decal hidden.
  const loader = new TextureLoader();
  let idleRequested = false;
  loader.load(
    quality.tier === 'high' ? LOGO_URLS.high : LOGO_URLS.other,
    (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = aniso;
      tex.generateMipmaps = true;
      (mug.decal.material as MeshStandardMaterial).map = tex;
      (mug.decal.material as MeshStandardMaterial).needsUpdate = true;
      mug.decal.visible = true;
      hooks.onAssetReady();
    },
    undefined,
    () => console.warn('Angular Café logo failed to load; decal slot left empty.'),
  );

  await stage('props');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  return {
    scene,
    devices: { laptop: laptop.display, phone: phone.display },
    steam,
    steamWorld,
    deviceGroups: { laptop: laptop.group, phone: stand.group },
    showIdleWallpaper() {
      if (idleRequested) return;
      idleRequested = true;
      loader.load(IDLE_WALLPAPER_URL, (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = SRGBColorSpace;
        laptop.setIdleImage(tex);
        hooks.onAssetReady();
      });
    },
    setLocale: (locale: Locale) => laptop.setLocale(locale),
    setTime(seconds: number) {
      speaker.glow.uniforms['uTime']!.value = seconds;
    },
    setShadowSize(size: number) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      renderer.shadowMap.needsUpdate = true;
    },
    dispose() {
      disposed = true;
      laptop.disposeLegends();
      disposeTree(scene);
      envTarget.dispose();
      blob.dispose();
      wisp.dispose();
      scene.environment = null;
      scene.clear();
    },
  };
}

export type { Texture };
