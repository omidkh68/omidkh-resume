import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Texture,
  Color,
} from 'three';

const VERT = /* glsl */ `
attribute vec4 aSeed; // x phase, y speed, z size, w lateral offset
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float p = fract(uTime * aSeed.y + aSeed.x);
  vec3 off = vec3(
    sin(p * 7.0 + aSeed.x * 20.0) * 0.011 * p + (aSeed.w - 0.5) * 0.02,
    p * 0.19,
    cos(p * 5.0 + aSeed.x * 9.0) * 0.008 * p
  );
  float s = aSeed.z * (0.55 + p * 1.5);
  vec4 mv = modelViewMatrix * vec4(off, 1.0);
  float a = (aSeed.x - 0.5) * 1.0 + p * 0.5;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  mv.xy += R * (position.xy * vec2(s * 0.7, s * 1.6));
  vAlpha = smoothstep(0.0, 0.14, p) * (1.0 - smoothstep(0.45, 1.0, p));
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float a = texture2D(uMap, vUv).a * vAlpha * uOpacity;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;

/** Soft shader-driven wisps: one instanced draw call, no particle state on the CPU. */
export class Steam {
  readonly mesh: Mesh;
  private readonly material: ShaderMaterial;

  constructor(wisp: Texture, count: number) {
    const base = new PlaneGeometry(1, 1);
    const geo = new InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seeds[i * 4] = (i + 0.37 * ((i * 7) % 5)) / count % 1; // phase, evenly spread
      seeds[i * 4 + 1] = 0.12 + ((i * 37) % 11) / 11 * 0.08; // speed (cycles per second)
      seeds[i * 4 + 2] = 0.03 + ((i * 53) % 7) / 7 * 0.02; // size
      seeds[i * 4 + 3] = ((i * 29) % 13) / 13; // lateral offset
    }
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4).setUsage(DynamicDrawUsage));
    geo.instanceCount = count;
    this.material = new ShaderMaterial({
      name: 'steam',
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: wisp },
        uColor: { value: new Color(0.96, 0.93, 0.9) },
        uOpacity: { value: 0.7 },
      },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new Mesh(geo, this.material);
    this.mesh.name = 'steam';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  setTime(seconds: number): void {
    this.material.uniforms['uTime']!.value = seconds;
  }
}
