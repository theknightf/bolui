// The camera side of the picture: HDR frame, bloom, film response, and a still image that keeps refining while you stand still.
// Also the live grass that grows around the visitor.
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, frag, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 vUv; ' + frag, depthTest: false, depthWrite: false, toneMapped: false, ...o });
export class Film {
  constructor(ren) {
    this.ren = ren; const gl = ren.getContext(); this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const t = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
    this.copy = pass({ t: t(), a: { value: 1 } }, 'uniform sampler2D t; uniform float a; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(60.)), a); }', { transparent: true });
    // contact shadows: horizon search in the depth buffer. Each refinement sample turns the search, so a still image ends up noise free
    this.shade = pass({ t: t(), z: t(), px: px(), pr: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() }, turn: { value: 0 }, amt: { value: 1 } }, `uniform sampler2D t, z; uniform vec2 px, nf; uniform vec4 pr; uniform float turn, amt;
      float dz(vec2 u){ return nf.x * nf.y / (nf.y - textureLod(z, u, 0.).r * (nf.y - nf.x)); } vec3 at(vec2 u){ float d = dz(u); return vec3((u * 2. - 1. + pr.zw) * pr.xy * d, -d); }
      void main(){ vec3 p = at(vUv); float d = -p.z; if (d > 40.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
      vec3 r = at(vUv + vec2(px.x, 0.)) - p, l = p - at(vUv - vec2(px.x, 0.)), u = at(vUv + vec2(0., px.y)) - p, b = p - at(vUv - vec2(0., px.y)); vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
      ivec2 ij = ivec2(gl_FragCoord.xy) & 3; const int BY[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); float cell = float(BY[ij.x + ij.y * 4]), ring = float((ij.x * 4 + ij.y * 9 + 3) & 15); float rn = fract((cell + .5) / 16. + turn * .618034), a = rn * 1.5707963, rad = .42, o = 0., sc = rad / (d * pr.y * 2.); sc = min(sc, .22);
      for (int i = 0; i < 2; i++) { vec2 v = vec2(cos(a), sin(a)); a += 1.5707963; for (int s = 0; s < 2; s++) { float h = 0.; vec2 w = s == 0 ? v : -v; for (int k = 0; k < 4; k++) { float f = (float(k) + fract((ring + .5) / 16. + turn * .381)) / 4.; f = f * f + .012; vec2 q = vUv + w * vec2(sc * px.x / px.y, sc) * f; vec3 e = at(q) - p; float m = length(e), g = dot(e, n) / max(m, 1e-4) - .06; h = max(h, g * smoothstep(rad * 1.5, rad * .3, m)); } o += h * h * .55 + h * .45; } }
      o = 1. - amt * min(.92, o * .25 * 1.35) * (1. - smoothstep(8., 16., d)); gl_FragColor = vec4(o, d, 0., 1.); }`);
    // 4 x 4 average that cancels the search pattern exactly, without crossing the edge of an object
    this.mix = pass({ t: t(), a: t(), z: t(), px: px(), hp: px(), nf: { value: new THREE.Vector2() } }, `uniform sampler2D t, a, z; uniform vec2 px, hp, nf; void main(){ vec3 c = min(texture2D(t, vUv).rgb, vec3(60.)); float d = nf.x * nf.y / (nf.y - textureLod(z, vUv, 0.).r * (nf.y - nf.x)); if (d > 40.) { gl_FragColor = vec4(c, 1.); return; }
      vec2 g = vec2(dFdx(d), dFdy(d)) * px.yx / px.yx; float slope = min(abs(g.x) + abs(g.y), d * .02), o = 0., w = 0.; vec2 base = (floor(vUv / hp - .5) + .5) * hp; for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { vec4 q = textureLod(a, base + vec2(x, y) * hp, 0.); float k = exp(-abs(q.g - d) / (d * .012 + slope * 5. + .004)) + 1e-4; o += q.r * k; w += k; } o /= w;
      vec3 al = c / (1. + dot(c, vec3(.33))); vec3 tint = pow(vec3(o), vec3(1.) - .28 * clamp(al, 0., 1.)); float lum = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * mix(tint, vec3(1.), smoothstep(2., 5., lum)), 1.); }`);
    // small copy of the finished frame, distance in alpha: polished surfaces look their reflections up in it on the next frame
    this.keep = pass({ t: t(), z: t(), nf: { value: new THREE.Vector2() } }, 'uniform sampler2D t, z; uniform vec2 nf; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(20.)), nf.x * nf.y / (nf.y - textureLod(z, vUv, 0.).r * (nf.y - nf.x))); }');
    this.ssr = { hist: { value: null }, histVP: { value: new THREE.Matrix4() }, histOn: { value: 0 }, histTurn: { value: 0 } };
    this.pick = pass({ t: t(), px: px(), e: { value: 1 } }, 'uniform sampler2D t; uniform vec2 px; uniform float e; vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb * e, vec3(24.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.9, 2.6, l) / (1. + .08 * l); } void main(){ gl_FragColor = vec4((s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1))) * .25, 1.); }');
    this.down = pass({ t: t(), px: px() }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += texture2D(t, vUv + px * vec2(-1.,-1.)).rgb + texture2D(t, vUv + px * vec2(1.,-1.)).rgb + texture2D(t, vUv + px * vec2(-1.,1.)).rgb + texture2D(t, vUv + px).rgb; gl_FragColor = vec4(c / 8., 1.); }');
    this.up = pass({ t: t(), px: px() }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture2D(t, vUv + px * vec2(x, y)).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16., 1.); }', { blending: THREE.AdditiveBlending, transparent: true });
    this.out = pass({ t: t(), b: t(), k: { value: .10 }, seed: { value: 0 } }, `uniform sampler2D t, b; uniform float k, seed; void main(){
      vec3 c = texture2D(t, vUv).rgb; vec3 g = texture2D(b, vUv).rgb; vec2 q = vUv - .5; c = c + g * k / max(.2, toneMappingExposure); c *= 1. - .30 * smoothstep(.25, .85, dot(q, q) * 1.8);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 o = gl_FragColor.rgb; float l = dot(o, vec3(.2126, .7152, .0722)); o = mix(vec3(l), o, 1.10); o = max(o, 0.); o = mix(o, o * o * (3. - 2. * o), .48); gl_FragColor.rgb = o;
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .011; }`, { toneMapped: true });
    this.n = 0;
  }
  size(w, h) { if (!this.ok) return; for (const k of ['rt', 'acc']) this[k]?.dispose(); for (const m of this.mips || []) m.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.ao?.dispose(); this.ao = new THREE.WebGLRenderTarget(w, h, o); this.half?.dispose(); this.hist?.dispose(); this.hist = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.ssr.histOn.value = 0; this.half = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.acc = new THREE.WebGLRenderTarget(w, h, o); this.mips = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); } this.w = w; this.h = h; this.n = 0; }
  draw(m, to, clear = true) { const r = this.ren, ac = r.autoClear; r.autoClear = clear; this.quad.material = m; r.setRenderTarget(to); r.render(this.sc, this.cam); r.autoClear = ac; }
  // add = false: a fresh frame. add = true: one more sub-pixel sample averaged into the still image
  render(scene, cam, add = false) {
    const r = this.ren; if (!this.ok) { r.setRenderTarget(null); r.render(scene, cam); return; } if (!add) this.n = 0;
    if (add) { const i = this.n + 1, H = (i, b) => { let f = 1, q = 0; while (i) { f /= b; q += f * (i % b); i = i / b | 0; } return q; }; cam.setViewOffset(this.w, this.h, H(i, 2) - .5, H(i, 3) - .5, this.w, this.h); }
    this.ssr.histTurn.value = add ? (this.n * .618034) % 1 : .5; r.setRenderTarget(this.rt); r.render(scene, cam); if (add) cam.clearViewOffset(); this.n++;
    { const U = this.shade.uniforms, e = cam.projectionMatrix.elements; U.t.value = this.rt.texture; U.z.value = this.rt.depthTexture; U.px.value.set(1 / this.w, 1 / this.h); U.pr.value.set(1 / e[0], 1 / e[5], 0, 0); U.nf.value.set(cam.near, cam.far); U.turn.value = this.n; this.draw(this.shade, this.half); const V = this.mix.uniforms; V.t.value = this.rt.texture; V.a.value = this.half.texture; V.z.value = this.rt.depthTexture; V.px.value.copy(U.px.value); V.hp.value.set(1 / this.half.width, 1 / this.half.height); V.nf.value.copy(U.nf.value); this.draw(this.mix, this.ao); }
    { const K = this.keep.uniforms; K.t.value = this.ao.texture; K.z.value = this.rt.depthTexture; K.nf.value.set(cam.near, cam.far); this.draw(this.keep, this.hist); this.ssr.hist.value = this.hist.texture; this.ssr.histVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.ssr.histOn.value = 1; }
    let src = this.ao; if (add || this.n > 1) { this.copy.uniforms.t.value = this.ao.texture; this.copy.uniforms.a.value = 1 / this.n; this.draw(this.copy, this.acc, false); src = this.acc; } else { this.copy.uniforms.t.value = this.ao.texture; this.copy.uniforms.a.value = 1; this.draw(this.copy, this.acc); }
    const M = this.mips, P = this.pick.uniforms; P.t.value = src.texture; P.px.value.set(1 / this.w, 1 / this.h); P.e.value = r.toneMappingExposure; this.draw(this.pick, M[0]);
    for (let i = 1; i < M.length; i++) { this.down.uniforms.t.value = M[i - 1].texture; this.down.uniforms.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this.draw(this.down, M[i]); }
    for (let i = M.length - 1; i > 0; i--) { this.up.uniforms.t.value = M[i].texture; this.up.uniforms.px.value.set(1 / M[i].width, 1 / M[i].height); this.draw(this.up, M[i - 1], false); }
    const O = this.out.uniforms; O.t.value = src.texture; O.b.value = M[0].texture; O.seed.value = this.n % 7; this.draw(this.out, null);
  }
}

// a carpet of real blades within 7 m of the visitor, lit by the same baked light as the lawn
export function makeGrass(tex, u, bmax) {
  const R = 7, S = .125, N = Math.floor(R * 2 / S), B = 5, pos = [], idx = []; let s = 11; const rn = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let b = 0; b < B; b++) { const a = rn() * 6.28, r = Math.sqrt(rn()) * .085, i = pos.length / 3; for (const [e, t] of [[-1, 0], [1, 0], [-1, .55], [1, .55], [0, 1]]) pos.push(b + (e + 1) * .25, t, a + 0 * r); idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const off = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { off[i * 4] = (i % N + rn()) * S; off[i * 4 + 1] = ((i / N | 0) + rn()) * S; off[i * 4 + 2] = rn(); off[i * 4 + 3] = rn(); } g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = N * N;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, sunT: { value: tex[0] }, lampT: { value: tex[1] }, mask: { value: tex[2] }, bm: { value: bmax }, L: { value: N * S }, R: { value: R }, time: { value: 0 }, eye: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 off; uniform sampler2D sunT, lampT, mask; uniform vec3 uSun, uLamp, eye; uniform float bm, L, R, time; varying vec3 c;
      void main(){ vec2 w = off.xy + floor((eye.xz - off.xy) / L + .5) * L; float id = floor(position.x), e = (position.x - id) * 4. - 1., t = position.y, a = position.z + off.z * 6.283; float h1 = fract(off.w * 7.13 + id * .377), h2 = fract(off.z * 5.71 + id * .619);
      vec2 p = w + vec2(cos(a * 2.3 + id), sin(a * 2.3 + id)) * (.02 + .07 * h1); vec2 q = vec2((p.x + 22.) / 54., (p.y + 45.) / 45.); float d = distance(p, eye.xz), k = step(.5, texture2D(mask, q).r) * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, .999) * (1. - smoothstep(R * .55, R * .98, d + h2 * .8));
      float H = (.045 + .05 * h1) * k, wd = (.0026 + .0011 * d * .55) * (1. - t * t) ; vec2 dir = vec2(cos(a), sin(a)), sd = vec2(-dir.y, dir.x); float bend = (.25 + .75 * h2) * t * t * H * .8 + .008 * t * sin(time * 1.7 + p.x * 1.3 + p.y); 
      vec3 P = vec3(p.x, -.062 + H * t * (1. - .18 * h2 * t), p.y); P.xz += dir * bend + sd * e * wd * step(.001, k); vec2 lq = vec2((q.x * 118. + .5) / 119., (q.y * 98. + .5) / 99.); vec3 s = texture2D(sunT, lq).rgb, l = texture2D(lampT, lq).rgb; vec3 B = (s * s * s * uSun + l * l * l * uLamp) * bm;
      vec3 al = mix(vec3(.030, .050, .012), mix(vec3(.105, .165, .040), vec3(.17, .185, .06), h1 * h1 * .8), t); c = al * B; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
    fragmentShader: `varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'Live_Grass'; return o;
}
