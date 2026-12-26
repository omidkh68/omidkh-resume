/**
 * Renders the original abstract device wallpapers (no third-party artwork) with a small fragment shader.
 *   node tools/render-wallpaper.mjs <outDir>   -> landscape.png, portrait.png (convert to WebP afterwards)
 */
import fs from 'fs';
import { launch } from '../tests/e2e/lib.mjs';
const out = process.argv[2];
const FRAG = `precision highp float; uniform vec2 R; uniform float P;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
// One soft sheet of folded light: returns (body, crest).
vec2 sheet(vec2 p, float y0, float amp, float f, float ph, float w){
  float y = y0 + amp * sin(p.x * f + ph) + amp * 0.45 * sin(p.x * f * 1.9 - ph * 1.7) + 0.05 * sin(p.x * 5.1 + ph * 3.0);
  float d = p.y - y;
  return vec2(smoothstep(0.0, -w, d) , exp(-abs(d) * 95.0) * 0.55 + exp(-max(-d, 0.0) * 9.0) * step(d, 0.0) * 0.5);
}
void main(){
  vec2 uv = gl_FragCoord.xy / R;
  vec2 p = (gl_FragCoord.xy - 0.5 * R) / min(R.x, R.y);
  float a = mix(-0.42, -0.95, P);
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  vec3 col = mix(vec3(0.020,0.032,0.044), vec3(0.030,0.066,0.078), smoothstep(-0.9, 0.9, p.y));
  col += vec3(0.020,0.075,0.080) * exp(-dot(p - vec2(0.35,0.45), p - vec2(0.35,0.45)) * 1.6);
  for (int i = 0; i < 7; i++) {
    float k = float(i) / 6.0;
    vec2 s = sheet(p, 0.62 - k * 1.12, 0.10 + 0.05 * k, 1.45 + 0.35 * k, 0.7 + k * 2.3, 0.55);
    vec3 cool = mix(vec3(0.050,0.200,0.215), vec3(0.030,0.085,0.130), k);
    vec3 warm = vec3(0.95,0.52,0.18);
    float side = smoothstep(-0.2, 1.25, p.x + 0.25 * sin(k * 6.0));
    vec3 tint = mix(cool, warm, side * (0.25 + 0.55 * smoothstep(0.35, 1.0, k)));
    col = mix(col, col * 0.80, s.x * 0.55);
    col += tint * s.y * (0.50 - 0.18 * k);
  }
  vec2 q = uv - 0.5; col *= 1.0 - 0.75 * dot(q, q);
  col = col / (1.0 + col * 0.55);
  col = pow(max(col, 0.0), vec3(1.0 / 1.55));
  col += (h(gl_FragCoord.xy) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`;
const b = await launch();
const page = await b.newPage();
for (const [name, w, h, portrait] of [['landscape', 1920, 1200, 0], ['portrait', 804, 1748, 1]]) {
  const data = await page.evaluate(([frag, w, h, portrait]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const gl = c.getContext('webgl', { preserveDrawingBuffer: true });
    const pr = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }'], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(gl.getUniformLocation(pr, 'R'), w, h); gl.uniform1f(gl.getUniformLocation(pr, 'P'), portrait);
    gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return c.toDataURL('image/png').split(',')[1];
  }, [FRAG, w, h, portrait]);
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
}
await b.close();
