import {showroom,CARS} from './showroom.js';
// The whole compound: one sun with real shadows, repeated blocks and planting drawn at the detail the distance needs.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { Film } from './look.js?12';
import { makeSky, WATER } from './sky.js?1';
import { makeUI } from './ui.js?8';
import { stops, more } from './compound-stops.js?5';

const $ = s => document.querySelector(s), body = document.body, touch = matchMedia('(pointer: coarse)').matches;
const T = await (await fetch('model/compound.json', { cache: 'no-cache' })).json(), [X0, Z0, X1, Z1] = T.bounds, BW = X1 - X0, BH = Z1 - Z0, Q = '?v=' + T.v;
// ------------------------------------------------------------------ map
const svg = $('#planSvg'), el = (n, a, p = svg) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
svg.setAttribute('viewBox', '-372 -196 742 446'); const M = T.map, dP = (p, o) => 'M' + p.map(q => q.join(' ')).join('L') + (o ? '' : 'Z'), pth = (p, c, a = {}) => el('path', { d: dP(p, a.o), class: c, ...a });
pth(M.ring, 'ring'); pth(M.lot, 'ring'); pth(M.lawn, 'green'); M.decks.forEach(p => pth(p, 'deck')); M.walks.forEach(p => pth(p, 'walk')); M.roads.forEach(r => pth(r.p, 'road', { o: 1, 'stroke-width': r.w })); M.plazas.forEach(p => pth(p, 'sq')); M.pools.forEach(p => pth(p, 'pool')); M.isles.forEach(p => pth(p, 'deck')); M.solids.forEach(p => pth(p, 'hall'));
const rotP = (x, z, r) => [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)], bl = {}; for (const b of T.blocks) { const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const [x, z] = rotP(a * b.l / 2, c * b.w / 2, b.r); return [(b.x + x).toFixed(1), (b.z + z).toFixed(1)]; }); const e = bl[b.id] = pth(p, 'bl', { tabindex: 0, role: 'button', 'aria-label': 'عمارة ' + b.id }); e.onclick = () => visit(b); e.onkeydown = v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); visit(b); } }; el('text', { x: b.x, y: b.z + 3, class: 'bn' }).textContent = b.id; }
for (const [t, x, z] of [['المول', -255, -81], ['المحلات', -80, -102], ['أكوا بارك', 128, -78], ['المدرسة', -205, 14], ['المسجد', -134, 128]]) el('text', { x, y: z, class: 'nm' }).textContent = t;
const you = el('g', { id: 'you' }); el('path', { d: 'M0 0L26 -16A31 31 0 0 1 26 16Z' }, you); el('circle', { r: 5 }, you);
// ------------------------------------------------------------------ renderer
const canvas = $('#view'), ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
// Use the same render scale for walking, turning and still views.
const renderScale = () => Math.min(1.5, Math.max(!touch && innerWidth*innerHeight<2100000 ? 1.25 : 1, window.devicePixelRatio || 1));
let dpr = renderScale(); ren.setPixelRatio(dpr); const film = new Film(ren); film.shade.uniforms.rad.value = .92; film.shade.uniforms.fall.value.set(58, 110); film.shade.uniforms.amt.value = 1.08;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; window.stuck('كارت الشاشة وقف العرض عشان الذاكرة. اقفل البرامج التقيلة وجرّب تاني.'); });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .12, 1700); cam.rotation.order = 'YXZ'; scene.background = new THREE.Color(0x0d2a22);
const skyMat = makeSky(), dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 48, 24), skyMat); dome.frustumCulled = false; dome.name = 'Sky'; scene.add(dome);
const unit = (...v) => new THREE.Vector3(...v).normalize(), MODES = {
  day: { dir: unit(-.45, .72, .55), sun: [6.45, 5.72, 4.68], env: .94, win: .10, out: 0, exp: .65, con: .24, dust: [.48, .17], dusk: 0, night: 0, fog: [.74, .82, .90], dens: .00055, haze: [.80, .87, .94], bounce: [.46, .40, .31] },
  dusk: { dir: unit(-.94, .30, .16), sun: [4.6, 2.0, .72], env: .72, win: .75, out: .8, exp: .84, con: .25, dust: [1.6, .50], dusk: 1, night: 0, fog: [.52, .38, .34], dens: .0009, haze: [.95, .62, .44], bounce: [.12, .06, .035] },
  night: { dir: unit(-.62, .52, -.40), sun: [.030, .042, .075], env: .6, win: 1, out: 1, exp: 1.27, con: .20, dust: [1.6, 1.2], dusk: 0, night: 1, fog: [.028, .034, .056], dens: .0011, haze: [.045, .050, .078], bounce: [.002, .003, .005] } };
const U = { time: { value: 0 }, lightT: { value: null }, groundT: { value: null }, poolT: { value: null }, mapB: { value: new THREE.Vector4(X0, Z0, BW, BH) }, uOut: { value: 0 }, uWin: { value: 0 }, bounce: { value: new THREE.Vector3() }, farT: { value: null }, farM: { value: new THREE.Matrix4() }, farOn: { value: 0 }, near0: { value: new THREE.Vector3() } };
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; const SR = 62; const shadowSize=touch?3072:Math.min(4096,ren.capabilities.maxTextureSize); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 420 }); sun.shadow.mapSize.set(shadowSize, shadowSize); sun.shadow.normalBias = .032; sun.shadow.bias = -.0004; sun.shadow.radius = 1.6; scene.add(sun, sun.target);

const VARY = /^(cSetts|cPlaza|cRed|cSandstone|cPink|cStoneDeck|cAsphalt|cWall|cBrown|cBand|cTaupe|cGrey|grass|cPitch|hedge|cStone|cRoof)$/;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\([^;]*;)/, '$1\n\t\tdirectLight.color *= sunFar( vWPos, vWN );'); if (!LIGHTS.includes('sunFar')) console.warn('far shadow not wired');
const COMMON = `
varying vec3 vWPos, vWN; uniform sampler2D lightT, farT; uniform vec4 mapB; uniform float uOut, farOn, time; uniform vec3 bounce, near0; uniform mat4 farM;
float vh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }
float sunFar(vec3 p, vec3 n){ float w = smoothstep(48., 58., distance(p.xz, near0.xz)); if (w * farOn < .01) return 1.; vec4 q = farM * vec4(p + n * .35, 1.); vec3 c = q.xyz * .5 + .5; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.; float s = 0.; vec2 px = vec2(1. / 4096.); for (int i = 0; i < 4; i++) s += step(c.z - .0009, texture2D(farT, c.xy + px * vec2(float(i & 1) - .5, float(i >> 1) - .5) * 1.4).r); return mix(1., s * .25, w); }`;
const AMBIENT = `
{ vec2 lq = (vWPos.xz + vWN.xz * 1.6 - mapB.xy) / mapB.zw; vec3 L = texture2D(lightT, lq).rgb; float inB = step(0., lq.x) * step(lq.x, 1.) * step(0., lq.y) * step(lq.y, 1.), up = smoothstep(0., 17., vWPos.y), sky = mix(1., mix(L.r, 1., up * .85), inB);
  reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= mix(.35, 1., sky);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * bounce * sky * (.55 - .45 * vWN.y);
  float g = L.g * L.g * 8. * inB, cy = L.b * L.b * 4. * inB, wall = 1. - abs(vWN.y); vec3 lampE = vec3(1.0, .66, .34) * g * mix((max(vWN.y, 0.) + .12) * exp(-max(0., vWPos.y - 3.) * .5), .55 * exp(-max(0., vWPos.y - 2.5) * .24), wall) + vec3(.10, .62, .70) * cy * .5 * exp(-vWPos.y * .5);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * lampE * uOut * LAMPK; }`;
const TRACE = `if (histOn > .5) { vec3 rd = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); rd.y = max(rd.y, .01); float a0 = .05, a1 = .05, hit = 0.; vec2 u = vec2(0.); for (int i = 1; i <= 26; i++) { float f = (float(i) - 1. + histTurn) / 26.; a1 = .05 + 95. * f * f * f; vec4 q = histVP * vec4(vWPos + rd * a1, 1.); u = q.xy / q.w * .5 + .5; if (q.w < .1 || u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break; float g = q.w - textureLod(hist, u, 0.).a; if (g > .05 && g < .5 + (a1 - a0) * 1.6) { hit = 1.; break; } a0 = a1; }
 if (hit > .5) { for (int i = 0; i < 5; i++) { float m = (a0 + a1) * .5; vec4 q = histVP * vec4(vWPos + rd * m, 1.); if (q.w > textureLod(hist, q.xy / q.w * .5 + .5, 0.).a + .05) a1 = m; else a0 = m; } vec4 q = histVP * vec4(vWPos + rd * a1, 1.); u = q.xy / q.w * .5 + .5; vec2 e = smoothstep(vec2(0.), vec2(.08), u) * smoothstep(vec2(0.), vec2(.08), 1. - u); radiance = mix(radiance, textureLod(hist, u, 1.).rgb, e.x * e.y); } }`;
const ROOMS = `varying vec4 vPane; varying vec2 vPUv; flat varying float vSeed; uniform float uWin; float ph(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 room(vec3 V, out float lit){ vec3 N = normalize(vWN), Tn = normalize(cross(vec3(0., 1., 0.), N)); float W = max(vPane.x, .5), H = max(vPane.y, .5), k = vPane.z, r1 = ph(vSeed), r2 = ph(vSeed + 7.7), r3 = ph(vSeed + 3.1); vec3 d = vec3(dot(V, Tn), V.y, -dot(V, N)); d.z = max(d.z, .02);
  float rw = W + 1.6, sill = k < .5 ? .85 : .05, dep = 3.6 + r3 * 1.6; vec3 p = vec3((vPUv.x - .5) * W, vPUv.y * H + sill, 0.); vec3 t3 = vec3(d.x > 0. ? (rw * .5 - p.x) / d.x : (-rw * .5 - p.x) / min(d.x, -1e-4), d.y > 0. ? (2.95 - p.y) / max(d.y, 1e-4) : -p.y / min(d.y, -1e-4), dep / d.z); float t = min(t3.x, min(t3.y, t3.z)); vec3 h = p + d * t;
  vec3 wallC = mix(vec3(.62, .54, .44), mix(vec3(.55, .60, .52), vec3(.70, .62, .54), r2), r1), c; if (t == t3.y) c = d.y > 0. ? vec3(.80, .76, .70) : mix(vec3(.30, .20, .13), vec3(.46, .40, .34), step(.5, r2)) * (.85 + .15 * step(.5, fract(h.x * 5.))); else { c = wallC * (t == t3.x ? .82 : 1.); if (t == t3.z) { vec2 f = vec2(h.x - (r3 - .5) * 1.2, h.y); c = mix(c, vec3(.16, .13, .11) + .2 * r2, step(abs(f.x), 1.0) * step(f.y, .82)); c = mix(c, mix(vec3(.52, .30, .16), vec3(.24, .32, .34), r2), step(abs(f.x + .1), .52) * step(abs(f.y - 1.62), .34)); } else if (h.z > 1.2 && h.z < 2.6 && h.y < 2.1) c *= .55 + .3 * r1; }
  float falloff = 1. / (1. + .10 * h.z * h.z); lit = step(1. - (k > 1.5 ? 1. : .46), r1 * .999 + (k > 1.5 ? 1. : 0.));
  vec3 inside = c * (vec3(.10, .115, .13) * (1. - uWin * .85) * falloff + vec3(1.0, .70, .40) * lit * uWin * (k > 1.5 ? 1.5 : 1.0) * (.55 + .5 * falloff));
  if (k > 2.5) inside += c * vec3(.16, .15, .13) * (1. - uWin); // shops are lit by day too
  if (k < 1.5) { float shut = .10 + .34 * r2 * step(.35, r3), e = min(vPUv.x, 1. - vPUv.x), full = step(.86, r3), cu = max(full, step(e, shut)), pl = .72 + .28 * sin(vPUv.x * W * 42. + r1 * 9.); vec3 cl = mix(vec3(.78, .72, .62), mix(vec3(.60, .56, .50), vec3(.80, .78, .74), r1), r2) * pl; inside = mix(inside, cl * (vec3(.11, .12, .13) * (1. - uWin * .85) + vec3(1., .66, .36) * lit * uWin * .42), cu * .94); }
  #ifdef FRAMED
    float fw = .055, fx = min(vPUv.x, 1. - vPUv.x) * W, fy = min(vPUv.y, 1. - vPUv.y) * H, fm = abs(vPUv.x - .5) * W, aa = max(fwidth(vPUv.x) * W, .004); float fr = max(max(1. - smoothstep(fw, fw + aa, fx), 1. - smoothstep(fw, fw + aa, fy)), 1. - smoothstep(fw * .5, fw * .5 + aa, fm)); inside = mix(inside, vec3(.012), fr);
  #endif
  return inside; }`;
let framed = false; const patched = new Map();
// Close-range automotive finishes. Keep the original instance colours and shared geometry.
function finish(m,lod) {
  const n=m.name;
  if(n==='cPaint' && lod<2) {
    const coat=new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(coat,m);
    m=coat;
    Object.assign(m,{clearcoat:.92,clearcoatRoughness:.095,roughness:.29,metalness:.48});
  }
  if(n==='cCarGlass') {
    m.color.set(0x142431);
    m.metalness=.28;
    m.roughness=.095;
  }
  if(n==='cRim') { m.color.set(0xd6d4ce); m.roughness=.21; }
  if(n==='cTyre') { m.color.set(0x242425); m.roughness=.73; }
  if(n==='cHead') { m.color.set(0x597085); m.roughness=.16; }
  return m;
}
function autoShader(s,f,n,lod) {
  if(lod>0) return f;
  if(n==='cPaint'||n==='cCarGlass'||n==='cGlass') {
    Object.assign(s.uniforms,film.ssr);
    // Unlike the pool, bodywork also reflects the road. Fade to the sky probe at screen edges.
    const trace=TRACE.replace('rd.y = max(rd.y, .01);','')
      .replace('if (histOn > .5)', 'if (histOn > .5 && length(vViewPosition)<38.)')
      .replace('e.x * e.y);','e.x * e.y * .68 * (1. - smoothstep(12.,38.,length(vViewPosition))));');
    f=f.replace('uniform sampler2D lightT,','uniform sampler2D hist; uniform mat4 histVP; uniform float histOn, histTurn; uniform sampler2D lightT,')
      .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n'+trace);
  }
  if(!['cPiano','cHead','cPaint','cTailRed'].includes(n)) return f;
  s.vertexShader='varying vec3 autoP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nautoP=position;');
  const detail={
    cPiano:`if(autoP.x < -1.95 && autoP.y < 1.04){
      vec2 cell=vec2(autoP.z+autoP.y,autoP.z-autoP.y)*35.;
      float aa=max(fwidth(cell.x),fwidth(cell.y));
      
      vec2 d=abs(fract(cell)-.5);
      float rim=smoothstep(.31,.47,max(d.x,d.y));
      diffuseColor.rgb+=vec3(.024,.028,.034)*mix(rim,.26,smoothstep(.24,.8,aa));
    }`,
    cHead:`float lens=pow(abs(cos(autoP.z*45.)),6.);
      diffuseColor.rgb*=.42+1.6*lens;
      totalEmissiveRadiance+=vec3(.72,.85,1.)*(.09+uOut*.6)*lens;`,
    cTailRed:`totalEmissiveRadiance+=vec3(.46,.009,.004)*(.1+.42*uOut)*(.7+.3*cos(autoP.y*250.));`,
    cPaint:`diffuseColor.rgb*=mix(.53,1.,smoothstep(.17,.85,autoP.y));`
  };
  return 'varying vec3 autoP;\n'+f.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+detail[n]);
}
function patch(m, lod = 0) {
  const key = m.name + '|' + lod; if (patched.has(key)) return patched.get(key); m = finish(m.clone(),lod); patched.set(key, m); const n = m.name, water = n === 'cWater', glass = n === 'cGlass', frame = glass && lod > 0; m.envMapIntensity = 1; if (m.alphaTest > 0) { m.alphaToCoverage = true; m.side = THREE.DoubleSide; } if (glass) { m.color.set(0x050607); m.roughness = .05; m.metalness = 0; m.emissive.set(0xffffff); m.emissiveIntensity = 1; } if (water) { m.emissive.setRGB(.31, .84, .89); }
  if (frame) m.defines = { ...m.defines, FRAMED: 1 }; m.customProgramCacheKey = () => [water, glass, frame, VARY.test(n), n === 'grass' || n === 'hedge'].join();
  film.ssr.histOn.value = 0; const deck = lod === 0 && /^(cRed|cSandstone|cStoneDeck|cPink)$/.test(n), lawn = n === 'grass'; { const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + (/^c(Paint|CarGlass|Head|Piano|TailRed)$/.test(n) ? n+lod : '') + deck + (m.alphaTest > 0 && /^ph_/.test(n)) + (n === 'cNet'); }
  m.defines = { ...m.defines, LAMPK: m.alphaTest > 0 ? '.62' : '1.75' }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); if (water) Object.assign(s.uniforms, film.ssr);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos, vWN;' + (glass ? '\nattribute vec4 _pane; varying vec4 vPane; varying vec2 vPUv; flat varying float vSeed;' : '')).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpq = vec4( transformed, 1. ); vec3 wnq = objectNormal;\n#ifdef USE_INSTANCING\nwpq = instanceMatrix * wpq; wnq = mat3( instanceMatrix ) * wnq;\n#endif\nvWPos = ( modelMatrix * wpq ).xyz; vWN = normalize( mat3( modelMatrix ) * wnq );' + (glass ? '\nvPane = _pane; vPUv = uv; vSeed = _pane.w;\n#ifdef USE_INSTANCING\nvSeed += floor( instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 9.1 );\n#endif' : ''));
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + (water ? '\n' + WATER.replace('uniform float time;', '').replace('uniform vec4 mapB;', '') : '') + (glass ? '\n' + ROOMS : '')).replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AMBIENT);
    if (n === 'cNet') f = f.replace('#include <map_fragment>', '{ vec2 q = vec2( dot( vWPos.xz, vec2( .8, .6 ) ) + vWPos.y, dot( vWPos.xz, vec2( .8, .6 ) ) - vWPos.y ) * 9.; vec2 g = abs( fract( q ) - .5 ), w = fwidth( q ); float a = max( smoothstep( .5 - .07 - w.x, .5 - .05, g.x ), smoothstep( .5 - .07 - w.y, .5 - .05, g.y ) ); diffuseColor.a *= mix( a, .22, smoothstep( .25, .7, max( w.x, w.y ) ) ); }');
    if (VARY.test(n)) { const leaf = /grass|hedge|cPitch/.test(n), wall = /cWall|cBrown|cBand|cTaupe|cGrey|cStone$/.test(n); f = f.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vWPos.xz + vWPos.y * vec2(.7, .4); float v = vn(q * .11) * .4 + vn(q * .6) * .35 + vn(q * 2.7) * .25; diffuseColor.rgb *= ' + (leaf ? '.66 + .68 * v' : wall ? '.93 + .11 * v' : '.82 + .34 * v') + ';' + (wall ? ' float st = vn(vec2(dot(vWPos.xz, vec2(1.7, 1.3)), vWPos.y * .16)); diffuseColor.rgb *= 1. - .07 * smoothstep(.55, .95, st) - .10 * exp(-vWPos.y * 2.2);' : '') + ' }'); }
    if (deck) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 pq = (vWPos.xz - mapB.xy) / mapB.zw; if (vWPos.y < .165 && texture2D(poolT, pq).r > .012) discard; }').replace('uniform sampler2D lightT,', 'uniform sampler2D poolT, lightT,');
    if (m.alphaTest > 0 && /^ph_/.test(n)) f = f.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = pow( diffuseColor.rgb, vec3( .86 ) ) * vec3( 1.03, 1.12, .77 );').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#if NUM_DIR_LIGHTS > 0\n{ float back = pow( saturate( dot( - geometryViewDir, directionalLights[ 0 ].direction ) ), 3. ); reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.0, 1.15, .45 ) * directionalLights[ 0 ].color * ( .035 + .20 * back ) * sunFar( vWPos, vWN ); }\n#endif');
    if (lawn) f = f.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vec3( .91, .98, .72 ) * 1.03;');
    if (water) f = f.replace('uniform sampler2D lightT,', 'uniform sampler2D hist; uniform mat4 histVP; uniform float histOn, histTurn; uniform sampler2D lightT,').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + TRACE).replace('#include <map_fragment>', 'vec3 wN, wGlow; diffuseColor.rgb = basin( vWPos, cameraPosition, wN, wGlow ) * vec3( .80, .60, .52 ); wGlow *= vec3( .8, .66, .60 );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= wGlow * uOut * .52;').replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( wN, 0. ) ).xyz );').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .04;');
    if (glass) f = f.replace('#include <emissivemap_fragment>', 'float lit; vec3 VV = normalize( vWPos - cameraPosition ); totalEmissiveRadiance = vPane.x > .01 ? room( VV, lit ) : mix( vec3( .012, .018, .022 ), vec3( .9, .62, .36 ) * ( .35 + .65 * vn( vWPos.xz * .8 + vWPos.y ) ), uWin * .8 );');
    s.fragmentShader = autoShader(s,f,n,lod); }; return m; }
// lawn and desert are one surface; anything paved is cut out of it
function terrainMat(g, d) { const m = new THREE.MeshStandardMaterial({ map: g.map, normalMap: g.normalMap, roughness: 1, metalness: 0, name: 'terrain' }); m.defines = { ...m.defines, LAMPK: '1.75' }; m.normalScale.set(.9, .9); m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { sandT: { value: d.map }, sandC: { value: d.color } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos, vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vWN = normalize( objectNormal );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + '\nuniform sampler2D groundT, sandT; uniform vec3 sandC;').replace('#include <map_fragment>', `vec2 gq = (vWPos.xz - mapB.xy) / mapB.zw; vec3 gm = texture2D(groundT, gq).rgb; float inB = step(.001, gq.x) * step(gq.x, .999) * step(.001, gq.y) * step(gq.y, .999); if (gm.r * inB > .5) discard;
      float v = vn(vWPos.xz * .11) * .4 + vn(vWPos.xz * .6) * .35 + vn(vWPos.xz * 2.7) * .25, gr = smoothstep(.35, .65, gm.g * inB + (v - .5) * .5); vec3 a = texture2D(map, vMapUv).rgb * mix(vec3(.80, .92, .52), vec3(.98, 1.02, .60), v) * (.72 + .55 * v), b = texture2D(sandT, vWPos.xz / 2.3).rgb * sandC * (.72 + .5 * v) * (.9 + .2 * vn(vWPos.xz * .02)); diffuseColor.rgb = mix(b, a, gr);`).replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AMBIENT); }; return m; }
// blades of grass around the visitor
function makeBlades() { const R = 7.5, S = .125, N = Math.floor(R * 2 / S), B = 5, p = [], ix = []; let s = 11; const rn = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let b = 0; b < B; b++) { const a = rn() * 6.28, i = p.length / 3; for (const [e, t] of [[-1, 0], [1, 0], [-1, .55], [1, .55], [0, 1]]) p.push(b + (e + 1) * .25, t, a); ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const off = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { off[i * 4] = (i % N + rn()) * S; off[i * 4 + 1] = ((i / N | 0) + rn()) * S; off[i * 4 + 2] = rn(); off[i * 4 + 3] = rn(); } g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = N * N;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { groundT: U.groundT, lightT: U.lightT, mapB: U.mapB, time: U.time, uOut: U.uOut, eye: { value: new THREE.Vector3() }, L: { value: N * S }, R: { value: R }, sunC: { value: new THREE.Vector3() }, skyC: { value: new THREE.Vector3() }, shT: { value: null }, shM: { value: new THREE.Matrix4() } }, vertexShader: `attribute vec4 off; uniform sampler2D groundT, lightT, shT; uniform vec4 mapB; uniform vec3 eye, sunC, skyC; uniform float L, R, time, uOut; uniform mat4 shM; varying vec3 c; float unpk(vec4 v){ return dot(v, vec4(255. / 256. / 16777216., 255. / 256. / 65536., 255. / 256. / 256., 255. / 256.)); }
    void main(){ vec2 w = off.xy + floor((eye.xz - off.xy) / L + .5) * L; float id = floor(position.x), e = (position.x - id) * 4. - 1., t = position.y, a = position.z + off.z * 6.283, h1 = fract(off.w * 7.13 + id * .377), h2 = fract(off.z * 5.71 + id * .619); vec2 p = w + vec2(cos(a * 2.3 + id), sin(a * 2.3 + id)) * (.02 + .07 * h1), q = (p - mapB.xy) / mapB.zw; vec3 gm = texture2D(groundT, q).rgb; float d = distance(p, eye.xz), k = step(gm.r, .3) * step(.55, gm.g) * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.) * (1. - smoothstep(R * .55, R * .98, d + h2 * .8));
    float H = (.05 + .06 * h1) * k, wd = (.0028 + .0008 * d) * (1. - t * t); vec2 dir = vec2(cos(a), sin(a)), sd = vec2(-dir.y, dir.x); vec3 P = vec3(p.x, .07 + H * t, p.y); P.xz += dir * ((.25 + .75 * h2) * t * t * H * .8 + .008 * t * sin(time * 1.7 + p.x * 1.3 + p.y)) + sd * e * wd * step(.001, k); vec4 sc = shM * vec4(P.x, .1, P.z, 1.); vec3 lt = texture2D(lightT, q).rgb; float dp = texture2D(shT, sc.xy).r, sh = step(sc.z - .001, dp);
    vec3 al = mix(vec3(.035, .058, .014), mix(vec3(.12, .185, .045), vec3(.19, .205, .07), h1 * h1 * .8), t); c = al * (sunC * sh * .55 + skyC * lt.r + vec3(1., .66, .34) * lt.g * lt.g * 8. * uOut * 1.75); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; }
// far trees: pictures of the real ones, lit like a rounded crown
const DIRS = 4; function impostors(names, tpl) { const cw = 224, ch = 320, rt = new THREE.WebGLRenderTarget(cw * DIRS, ch * names.length, { type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sc = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), size = {}; const tm = ren.toneMapping; ren.toneMapping = THREE.NoToneMapping; const cc = ren.getClearColor(new THREE.Color()), ca = ren.getClearAlpha(); ren.setClearColor(0x26331a, 0); ren.setRenderTarget(rt); ren.clear();
  names.forEach((n, i) => { const g = new THREE.Group(), box = new THREE.Box3(); for (const p of tpl[n + '_0']) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); const m = p.src; g.add(new THREE.Mesh(p.geometry, new THREE.MeshBasicMaterial({ map: m.map, color: m.color, alphaTest: m.alphaTest, side: THREE.DoubleSide }))); } const w = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 2, h = box.max.y; size[n] = [w, h]; sc.add(g); Object.assign(oc, { left: -w / 2, right: w / 2, top: h, bottom: 0 }); oc.updateProjectionMatrix(); for (let d = 0; d < DIRS; d++) { const a = d / DIRS * 6.2832; oc.position.set(Math.sin(a) * 30, 0, Math.cos(a) * 30); oc.lookAt(0, 0, 0); rt.viewport.set(d * cw, i * ch, cw, ch); ren.setRenderTarget(rt); ren.autoClear = false; ren.render(sc, oc); ren.autoClear = true; } sc.remove(g); }); ren.setRenderTarget(null); ren.setClearColor(cc, ca); ren.toneMapping = tm;
  const mats = names.map((n, i) => { const m = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: .42, roughness: 1, name: 'imp_' + n, side: THREE.DoubleSide }); m.defines = { ...m.defines, LAMPK: '.62' }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos, vWN;').replace('#include <uv_vertex>', `#include <uv_vertex>\nfloat dv = floor(fract(instanceMatrix[3].x * .37 + instanceMatrix[3].z * .53) * ${DIRS}.); vMapUv = vec2((uv.x + dv) / ${DIRS}., (uv.y + ${i}.) / ${names.length}.);`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <project_vertex>', 'vec3 ip = instanceMatrix[3].xyz; float is = length(instanceMatrix[1].xyz); vec3 to = cameraPosition - ip; to.y = 0.; to = normalize(to + 1e-4); vec3 rt = vec3(to.z, 0., -to.x), wp = ip + rt * position.x * is + vec3(0., position.y * is, 0.); vec4 mvPosition = viewMatrix * vec4(wp, 1.); gl_Position = projectionMatrix * mvPosition; vWPos = wp; vWN = normalize(rt * (uv.x - .5) * 1.7 + vec3(0., (uv.y - .45) * 1.5 + .25, 0.) + to * .55); vNormal = normalize((viewMatrix * vec4(vWN, 0.)).xyz);').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = objectNormal;').replace('#include <normal_vertex>', '').replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(wp, 1.);'); s.vertexShader = s.vertexShader.replace(/varying vec3 vNormal;/, 'varying vec3 vNormal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AMBIENT); }; return m; }); return { mats, size }; }

// ------------------------------------------------------------------ building the scene
const groups = [], jets = []; let blades, ready = false, walking = false, mode = 'day', fadeMode = null, envs = {}, cur = null, staticG = new THREE.Group();
const dummy = new THREE.Matrix4(), qq = new THREE.Quaternion(), YY = new THREE.Vector3(0, 1, 0), vv = new THREE.Vector3(), sv = new THREE.Vector3();
function family(name, tpl, list, levels, colors) { // levels: [[template or 'none', up to distance, casts near shadow]]
  const n = list.length / 5, mat = new Float32Array(n * 16), pos3 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [x, y, z, r, s] = list.slice(i * 5, i * 5 + 5); dummy.compose(vv.set(x, y, z), qq.setFromAxisAngle(YY, r), sv.set(s, s, s)); dummy.toArray(mat, i * 16); pos3.set([x, y, z], i * 3); }
  const L = levels.map(([t, far, cast, imp]) => { const parts = imp ? [{ geometry: imp.g, material: imp.m }] : tpl[t]; let r = 0; const ms = parts.map(p => { p.geometry.computeBoundingSphere(); r = Math.max(r, p.geometry.boundingSphere.radius + p.geometry.boundingSphere.center.length()); const im = new THREE.InstancedMesh(p.geometry, p.material, n); im.frustumCulled = false; im.castShadow = cast && !p.material.transparent; im.receiveShadow = true; im.count = 0; im.name = name; im.userData.paint = p.material.name === 'cPaint'; if (im.userData.paint && colors) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); scene.add(im); return im; }); return { far, ms, r, imp: !!imp }; }); groups.push({ name, n, mat, pos3, L, colors }); }
const fr = new THREE.Frustum(), pm4 = new THREE.Matrix4(), sph = new THREE.Sphere(); let sel = { x: 1e9, z: 0, yaw: 9, y: 0, cull: null };
function choose(cull = true) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; for (const g of groups) { for (const l of g.L) l.c = 0; for (let i = 0; i < g.n; i++) { const x = g.pos3[i * 3], y = g.pos3[i * 3 + 1], z = g.pos3[i * 3 + 2], d = Math.hypot(x - cx, (y - cy) * (g.name.startsWith('bldg') ? .3 : 1), z - cz); let k = 0; while (k < g.L.length && d > g.L[k].far) k++; if (k === g.L.length) continue; const l = g.L[k]; if (cull) { sph.center.set(x, y + l.r * .4, z); sph.radius = l.r * 1.25; if (!fr.intersectsSphere(sph)) continue; } else if (d > 105 && !g.name.startsWith('bldg')) { sph.center.set(x, y + l.r * .4, z); sph.radius = l.r * 1.25; if (!fr.intersectsSphere(sph)) continue; } for (const m of l.ms) { const a = m.instanceMatrix.array; for (let q = 0; q < 16; q++) a[l.c * 16 + q] = g.mat[i * 16 + q]; if (m.userData.paint && g.colors) m.instanceColor.array.set(g.colors.subarray(i * 3, i * 3 + 3), l.c * 3); } l.c++; } for (const l of g.L) for (const m of l.ms) { m.count = l.c; m.visible = l.c > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, l.c * 16); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } sel = { x: cx, y: cy, z: cz, yaw: cam.rotation.y, pit: cam.rotation.x, cull }; }
const swim = new THREE.Vector3(1e9, 0, 0); let shadowOn = false;
function nearShadow() { const d = MODES[mode].dir, f = fly ? 0 : 18, cx = pos.x - Math.sin(yaw) * f, cz = pos.z - Math.cos(yaw) * f; swim.set(pos.x, 0, pos.z); const c = new THREE.Vector3(cx, 0, cz); const t = 124 / shadowSize, m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), YY), i = m.clone().invert(); c.applyMatrix4(i); c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.applyMatrix4(m); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(d, 210); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); U.near0.value.set(cx, 0, cz); choose(false); ren.shadowMap.needsUpdate = true; shadowOn = true; }
let farRT; function farShadow() { const N = 4096, d = MODES[mode].dir; farRT ||= (() => { const r = new THREE.WebGLRenderTarget(N, N, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); r.depthTexture = new THREE.DepthTexture(N, N, THREE.UnsignedIntType); return r; })(); const oc = new THREE.OrthographicCamera(-430, 430, 290, -290, 1, 1500); oc.up.set(0, 0, -1); oc.position.copy(d).multiplyScalar(700); oc.lookAt(0, 0, 0); { const b = new THREE.Box3(), v = new THREE.Vector3(); oc.updateMatrixWorld(); for (const x of [X0, X1]) for (const z of [Z0, Z1]) for (const y of [0, 20]) b.expandByPoint(v.set(x, y, z).applyMatrix4(oc.matrixWorldInverse)); Object.assign(oc, { left: b.min.x, right: b.max.x, top: b.max.y, bottom: b.min.y, near: -b.max.z - 5, far: -b.min.z + 5 }); oc.updateProjectionMatrix(); }
  const shown = []; for (const g of groups) for (const [k, l] of g.L.entries()) { const use = k === Math.min(1, g.L.length - 1) && !l.imp && !/bench|bin|sign|umbrella/.test(g.name); for (const m of l.ms) { shown.push([m, m.count, m.visible]); m.visible = use && !m.material.transparent; if (use) { m.count = g.n; m.instanceMatrix.array.set(g.mat); m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true; } } } const ov = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), hid = [dome, blades, ...jets].filter(Boolean); hid.forEach(o => o.visible = false); scene.overrideMaterial = ov; const su = ren.shadowMap.needsUpdate; ren.shadowMap.needsUpdate = false; ren.setRenderTarget(farRT); ren.clear(); ren.render(scene, oc); ren.setRenderTarget(null); scene.overrideMaterial = null; ren.shadowMap.needsUpdate = su; hid.forEach(o => o.visible = true); for (const [m, c, v] of shown) { m.count = c; m.visible = v; } U.farT.value = farRT.depthTexture; U.farM.value.multiplyMatrices(oc.projectionMatrix, oc.matrixWorldInverse); U.farOn.value = 1; film.shade.uniforms.farT.value = U.farT.value; film.shade.uniforms.farM.value.copy(U.farM.value); sel.x = 1e9; }
let pm; function sky(m) { if (envs[m]) return envs[m]; const s = new THREE.Scene(), mt = makeSky(), g = MODES[m]; for (const k of ['s0', 's1', 's2']) mt.uniforms[k].value = skyMat.uniforms[k].value; mt.uniforms.dusk.value = g.dusk; mt.uniforms.night.value = g.night; mt.uniforms.haze.value.setRGB(...g.haze); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mt)); const gr = new THREE.Mesh(new THREE.CircleGeometry(49, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(...{ day: [.30, .29, .24], dusk: [.13, .085, .06], night: [.006, .007, .010] }[m]) })); gr.rotation.x = -Math.PI / 2; gr.position.y = -1; s.add(gr); const tm = ren.toneMapping; ren.toneMapping = THREE.NoToneMapping; envs[m] = pm.fromScene(s, 0, .1, 100).texture; ren.toneMapping = tm; return envs[m]; }
function apply(m) { const g = cur = MODES[m]; mode = m; sun.color.setRGB(1, 1, 1); sun.intensity = 1; { const k = Math.max(...g.sun); sun.color.setRGB(...g.sun.map(v => v / k)); sun.intensity = k; } scene.environment = sky(m); scene.environmentIntensity = g.env; U.uOut.value = g.out; U.uWin.value = g.win; U.bounce.value.set(...g.bounce); ren.toneMappingExposure = g.exp; film.out.uniforms.con.value = g.con; skyMat.uniforms.dusk.value = g.dusk; skyMat.uniforms.night.value = g.night; skyMat.uniforms.haze.value.setRGB(...g.haze); { const V = film.mix.uniforms; film.shade.uniforms.air.value = V.air.value = 1; V.sunD.value.copy(g.dir); V.sunC.value.set(...g.sun); V.hazeC.value.set(...g.fog); V.dust.value.set(...g.dust); } for (const p of patched.values()) if (/cLampHead|cLed|cPoolLed/.test(p.name)) p.emissiveIntensity = p.userData.base * Math.max(g.out, /cLed/.test(p.name) ? .25 : 0); if (blades) { const b = blades.material.uniforms; b.sunC.value.set(...g.sun); b.skyC.value.set(...{ day: [.95, 1.1, 1.25], dusk: [.5, .36, .34], night: [.02, .025, .045] }[m]); } farShadow(); swim.x = 1e9; body.dataset.mode = m; for (const b of document.querySelectorAll('#mood [data-m]')) b.setAttribute('aria-pressed', b.dataset.m === m); dirty = 3; }
const setMode = m => { if (m === mode || !ready) return; fade(() => apply(m)); };

function label(text, w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h, text); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function signage() { const add = (tex, w, h, x, y, z, r, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(Object.assign(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .3, roughness: .5, name: 'text' + patched.size }), o))); m.position.set(x, y, z); m.rotation.y = r; m.receiveShadow = true; staticG.add(m); };
  { const cols = 8, rows = 6, cw = 160, ch = 100, t = label('', cw * cols, ch * rows, (x) => { x.fillStyle = '#12362c'; x.fillRect(0, 0, 9999, 9999); T.signs.forEach((s, i) => { const u = i % cols * cw, v = (i / cols | 0) * ch; x.fillStyle = '#d2b070'; x.fillRect(u + 14, v + 78, cw - 28, 3); x.fillStyle = '#f3eddf'; x.font = '58px Marcellus'; x.textAlign = 'center'; x.fillText(s.id, u + cw / 2, v + 62); }); }), p = [], uv = [], nn = [], ix = []; T.signs.forEach((s, i) => { const u = i % cols / cols, v = 1 - ((i / cols | 0) + 1) / rows, c = Math.cos(s.r), n = Math.sin(s.r); for (const f of [1, -1]) { const b = p.length / 3; for (const [a, d] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const lx = a * .62 * f, lz = .118 * f; p.push(s.x + lx * c + lz * n, .24 + d * .82, s.z - lx * n + lz * c); nn.push(n * f, 0, c * f); uv.push(u + (a + 1) / 2 / cols, v + d / rows); } ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ map: t, roughness: .45, name: 'ids' }))); m.receiveShadow = true; staticG.add(m); }
  const num = {}; for (const n of T.numbers) add(num[n.n] ||= label(String(n.n), 128, 128, (x, w, h, s) => { x.fillStyle = '#fff'; x.font = '500 112px Alexandria'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, w / 2, h / 2 + 6); }), 1.45, 1.45, n.x, n.y, n.z, n.r);
  const bv = label('BOULEVARD', 1024, 160, (x, w, h, s) => { x.fillStyle = '#fff'; x.font = '132px Marcellus'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '14px'; x.fillText(s, w / 2, h / 2 + 6); }); for (const [x, z, a, w] of [[17.2, 186.6, -17, 11], [245.4, -21.6, 90, 6.4]]) for (const f of [0, 1]) { const r = a * Math.PI / 180 + f * Math.PI, n = [Math.sin(r), Math.cos(r)]; add(bv, w, w * .156, x + n[0] * 1.79, 7.15, z + n[1] * 1.79, r); } }
function fountains() { const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: U.time, sunC: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: 'varying vec2 u; varying float s; void main(){ u = uv; s = instanceMatrix[3].x; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; varying float s; uniform float time; uniform vec3 tint; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ float x = abs(u.x - .5) * 2., y = u.y, w = mix(1., .16, sqrt(y)), core = 1. - smoothstep(w * .3, w, x); float st = n(vec2(u.x * 26. + s, y * 7. - time * 3.4)) * .6 + n(vec2(u.x * 60. + s, y * 18. - time * 5.)) * .5; float a = core * smoothstep(.28, .85, st + .28 * (1. - x)) * (1. - smoothstep(.82, 1., y)) * .75; gl_FragColor = vec4(tint, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), T.jets.length * 2); T.jets.forEach(([x, y, z, h, w], i) => { for (const k of [0, 1]) { dummy.compose(vv.set(x, y, z), qq.setFromAxisAngle(YY, k * 1.57 + i), sv.set(w * 2 + h * .32, h, 1)); im.setMatrixAt(i * 2 + k, dummy); } }); im.frustumCulled = false; scene.add(im); jets.push(im); }

// Front faces +Z in these four source assets. Parking spaces face -X.
const models = {
  car_grand:['evo',4.37,.59], car_seven:['evo',4.37,.59],
  car_box:['g',4.82,.59], car_limo:['bmw',4.79,.60],
  car_royal:['bmw',4.79,.60], car_coupe:['911',4.54,.54]
};
const fleetLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const imports = new Map();
function importCar([id,length],level) {
  const key=id+'-'+level;
  if(!imports.has(key)) imports.set(key,(async()=>{
    const file='model/car-'+id+(level?'-mid':'')+'.glb';
    const {scene:root}=await fleetLoader.loadAsync(file);
    const box=new THREE.Box3().setFromObject(root,true);
    const center=box.getCenter(new THREE.Vector3());
    const scale=length/(box.max.z-box.min.z);
    const transform=new THREE.Matrix4().makeRotationY(-Math.PI/2)
      .multiply(new THREE.Matrix4().makeScale(scale,scale,scale))
      .multiply(new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z));
    const parts=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.clone();
      for(const attr of ['position','normal']){
        const a=g.attributes[attr];
        if(!a) continue;
        const f=new THREE.Float32BufferAttribute(new Float32Array(a.count*3),3);
        for(let i=0;i<a.count;i++)f.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
        g.setAttribute(attr,f);
      }
      g.applyMatrix4(transform.clone().multiply(o.matrixWorld));
      const m=o.material.clone();
      if(/glass|windows/i.test(m.name)){m.roughness=.1;m.envMapIntensity=1.1}
      if(/car_body|body151/i.test(m.name))m.roughness=.26;
      if(id==='bmw' && /m8rim0011/i.test(m.name)){
        m.color.set(0x202125);m.roughness=.81;m.metalness=0;
      }else if(id==='bmw' && /m8rim1/i.test(m.name)){
        m.color.set(0x83878c);m.roughness=.26;m.metalness=.84;
      }
      if(id==='evo' && /glass/i.test(m.name)){
        m.color.set(0x15212d);m.opacity=.88;m.metalness=.22;
      }
      m.name=key+'-'+o.material.id;
      parts.push({geometry:g,material:patch(m,level)});
    });
    if(!parts.length)throw Error(file);
    return parts;
  })());
  return imports.get(key);
}
async function parkFleet(tpl,src){
  await Promise.all(Object.entries(models).map(async ([k,spec])=>{
    try {
      const [near,mid]=await Promise.all([0,1].map(l=>importCar(spec,l)));
      tpl[k+'_0']=near;tpl[k+'_1']=mid;
    }catch(e){
      console.warn('Using local fallback for '+k,e);
      tpl[k+'_0']=showroom(k,src,patch);
    }
  }));
}

// Model heights in metres. Keep the planting centres and scale variation from the site plan.
const planting = [
  ['palm','date',9.35], ['ficus','olive',5.12],
  ['shrub','shrub_02',.91], ['flower','daisy',.76]
];
async function landscape(tpl) {
  await Promise.all(planting.map(async ([kind,id,height])=>{
    try {
      const {scene:root}=await fleetLoader.loadAsync('model/flora-'+id+'.glb');
      const bounds=new THREE.Box3().setFromObject(root,true);
      const centre=bounds.getCenter(new THREE.Vector3());
      const scale=height/(bounds.max.y-bounds.min.y);
      // Anchor at the base of the trunk, independent of asymmetric crowns.
      if(kind==='palm'||kind==='ficus'){
        const foot=new THREE.Box3(), v=new THREE.Vector3();
        root.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position;
          for(let i=0;i<p.count;i++){
            v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
            if((v.y-bounds.min.y)*scale<.16)foot.expandByPoint(v);
          }
        });
        if(!foot.isEmpty())foot.getCenter(centre);
      }
      const matrix=new THREE.Matrix4().makeScale(scale,scale,scale)
        .multiply(new THREE.Matrix4().makeTranslation(-centre.x,-bounds.min.y-(kind==='ficus'?.22:.04)/scale,-centre.z));
      const parts=[];
      root.traverse(o=>{
        if(!o.isMesh)return;
        const g=o.geometry.clone();
        for(const key of ['position','normal']){
          const a=g.attributes[key];if(!a)continue;
          const floats=new THREE.Float32BufferAttribute(new Float32Array(a.count*3),3);
          for(let i=0;i<a.count;i++)floats.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
          g.setAttribute(key,floats);
        }
        g.applyMatrix4(matrix.clone().multiply(o.matrixWorld));
        const src=o.material.clone();
        src.name='ph_'+id+'_'+parts.length;
        if(src.map)src.map.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());
        if(src.alphaTest>0)src.alphaTest=id==='olive'?.27:.34;
        if(id==='date'&&src.alphaTest)src.color.multiply(new THREE.Color(.66,.84,.68));
        parts.push({geometry:g,src,material:patch(src)});
      });
      if(!parts.length)throw Error('Empty plant');
      const key=kind+'_0';
      if(kind==='flower'||kind==='shrub')tpl[key].push(...parts);
      else tpl[key]=parts;
    }catch(e){console.warn('Plant fallback',id,e)}
  }));
}

// A single visit keeps the outdoor camera and the selected light preset.
const buildingsU = T.blocks.filter(b=>b.t==='U');
const portal = document.querySelector('#entryPin'), suite=document.querySelector('#suite');
const shortcut=$('#unit'), statusLine=$('#arrival'), back=$('#outside');
let doorU=null, inside=null, pending=false, timer;
function locateUnit(){
  const candidates=buildingsU.map(b=>{
    const dx=pos.x-b.door[0], dz=pos.z-b.door[1];
    return {b,d:Math.hypot(dx,dz),front:dx*b.out[0]+dz*b.out[1]};
  }).sort((a,b)=>a.d-b.d);
  const close=candidates.find(q=>q.front>-.2 && q.d<36);
  doorU=close?.b;
  portal.hidden=true;
  shortcut.textContent=close && !fly ? 'شقة '+doorU.id : 'شقة Type U';
  if(!close||fly)return;
  cam.updateMatrixWorld();
  const v=new THREE.Vector3(doorU.door[0],2.1,doorU.door[1]).project(cam);
  if(v.z< -1||v.z>1||Math.abs(v.x)>.83||Math.abs(v.y)>.56)return;
  portal.style.left=(v.x+1)*50+'%';
  portal.style.top=(1-v.y)*50+'%';
  portal.textContent='ادخل الشقة · '+doorU.id;
  portal.hidden=false;
}
function exitUnit(){
  if(!suite.open)return;
  clearTimeout(timer);
  const light=inside?.contentDocument?.body?.dataset.mode;
  inside?.contentWindow?.__tour?.ren.forceContextLoss();
  inside?.remove();inside=null;suite.close();
  resize();swim.x=1e9;
  if(Object.hasOwn(MODES,light)&&light!==mode)apply(light);
  last=performance.now();dirty=3;
  if(walking)canvas.focus({preventScroll:true});
}
function enterUnit(b){
  if(suite.open)return;
  if(!ready){pending=true;$('.switch').textContent='جاري تجهيز الجولة…';return}
  ui.close();ui.shut();keys.clear();target=null;vel.set(0,0);joy.x=joy.y=0;
  if(!walking){
    b=buildingsU.find(q=>q.id==='U-01');
    const [x,z]=b.door;
    place([x+b.out[0]*9,z+b.out[1]*9,x,2.4,z]);walk();
  }
  statusLine.textContent=b?'جاري تجهيز الشقة النموذجية · '+b.id:'جاري تجهيز شقة Type U…';
  suite.classList.remove('entered');suite.showModal();
  // Release the multisample, history and bloom buffers while the interior owns the screen.
  film.size(8,8);
  inside=document.createElement('iframe');
  inside.title='جولة الشقة النموذجية Type U';
  inside.src='index.html?inside='+mode;
  suite.prepend(inside);
  timer=setTimeout(()=>{if(!suite.classList.contains('entered'))statusLine.textContent='التحميل بياخد وقت. تقدر ترجع للكمباوند في أي وقت.'},60000);
}
addEventListener('message',e=>{
  if(!inside||e.source!==inside.contentWindow||e.origin!==location.origin)return;
  if(e.data==='unit-ready'){clearTimeout(timer);suite.classList.add('entered');inside.focus();inside.contentDocument.querySelector('#view').focus()}
  if(e.data==='unit-exit')exitUnit();
  if(e.data==='unit-error'){clearTimeout(timer);statusLine.textContent='تعذّر تحميل الشقة. ارجع للكمباوند وجرّب تاني.'}
});
suite.oncancel=e=>{e.preventDefault();exitUnit()};
back.onclick=exitUnit;
shortcut.onclick=portal.onclick=()=>enterUnit(doorU);
document.addEventListener('click',e=>{
  if(e.target.closest('.switch,#card .go')){e.preventDefault();enterUnit(doorU)}
});
addEventListener('keydown',e=>{
  if(!suite.open&&walking&&!e.repeat&&e.code==='Enter'&&!portal.hidden&&e.target===canvas)enterUnit(doorU);
});

async function load() {

  const txt = $('#enterText'), tl = async (f, srgb, mip) => { const t = await new THREE.TextureLoader().loadAsync('model/' + f + Q); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = !!mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; return t; };
  const maps = Promise.all([tl('compound-ground.png'), tl('compound-light.png'), tl('compound-pools.png'), ...['sky0.jpg', 'sky1.jpg', 'sky2.jpg'].map(async (f, i) => { const t = await new THREE.TextureLoader().loadAsync('model/' + f); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; skyMat.uniforms['s' + i].value = t; }), document.fonts.load('58px Marcellus'), document.fonts.load('500 60px Alexandria')]);
  const gltf = await new Promise((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('model/compound.glb' + Q, ok, e => { txt.textContent = `بنجهّزه ${Math.round(Math.min(1, e.loaded / (e.total || 16e6)) * 100)}٪`; }, no)); const [gT, lT, pT] = await maps; U.groundT.value = gT; U.lightT.value = lT; U.poolT.value = pT; txt.textContent = 'بنظبط الشمس'; await new Promise(r => setTimeout(r, 30));
  { const c = document.createElement('canvas'), i = gT.image; c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; wallsW = c.width; wallsH = c.height; walls = new Uint8Array(wallsW * wallsH); for (let k = 0; k < walls.length; k++) walls[k] = d[k * 4 + 2] > 110 ? 1 : 0; }
  const an = Math.min(16, ren.capabilities.getMaxAnisotropy()), tpl = {}, src = {}; for (const n of gltf.scene.children) { const lod = +(n.name.match(/_(\d)$/)?.[1] || 0), parts = []; n.traverse(o => { if (!o.isMesh) return; const m = o.material; src[m.name] ||= m; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = an; o.updateWorldMatrix(true, false); const g = o.geometry.clone(); for (const k of ["position", "normal"]) { const a = g.attributes[k], f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); } g.applyMatrix4(o.matrixWorld); if (m.name === 'cGlass' && !g.attributes._pane) g.setAttribute('_pane', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); if (!m.userData.base) m.userData.base = m.emissiveIntensity * (m.userData.emissiveStrength || 1); parts.push({ geometry: g, src: m, material: patch(m, n.name.startsWith('static') ? 0 : lod) }); }); if (n.name.startsWith('static')) for (const p of parts) { const o = new THREE.Mesh(p.geometry, p.material); o.name = p.material.name; const flat = /^(cSetts|cPlaza|cRed|cSandstone|cPink|cStoneDeck|cAsphalt|cLine|cWater|cPitch|cTrack|grass)$/.test(o.name); o.castShadow = !flat && !p.material.transparent; o.receiveShadow = true; staticG.add(o); } else tpl[n.name] = parts; }
  scene.add(staticG); { const g = new THREE.PlaneGeometry(3400, 3400, 110, 110); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x * .9, z) , e = Math.max(0, Math.min(1, (d - 520) / 900)), w = Math.sin(x * .0041 + 1.7 * Math.sin(z * .0023)) * Math.cos(z * .0037 + 1.3 * Math.sin(x * .0019)) + .45 * Math.sin(x * .011 + z * .007) * Math.cos(z * .013 - x * .004); uv.setXY(i, x / 1.9, z / 1.9); p.setY(i, e * e * (3 - 2 * e) * (9 + 17 * Math.max(-.3, w))); } p.needsUpdate = true; g.computeVertexNormals(); const t = new THREE.Mesh(g, terrainMat(src.grass, src.cSandPit)); t.position.y = .07; t.receiveShadow = true; t.name = 'terrain'; staticG.add(t); }
  await landscape(tpl);
  pm = new THREE.PMREMGenerator(ren); const trees = ['shadeA', 'shadeB', 'ficus', 'cypress', 'palm'], im = impostors(trees, tpl), P = T.place; trees.forEach((n, i) => { const g = new THREE.PlaneGeometry(...im.size[n]); g.translate(0, im.size[n][1] / 2, 0); family(n, tpl, P[n] || [], [[n + '_0', n === 'palm' ? 68 : n === 'ficus' ? 44 : 34, true], [n + '_1', 85, true], [null, 1500, false, { g, m: im.mats[i] }]]); });
  for (const n of Object.keys(P)) { if (trees.includes(n)) continue; if (/^bldg/.test(n)) family(n, tpl, P[n], [[n + '_0', touch ? 74 : 95, true], [n + '_1', 220, true], [n + '_2', 1600, true]]); else if (/^(shops|mall|school|club)/.test(n)) family(n, tpl, P[n], [[n + '_0', 130, true], [n + '_1', 1600, true]]); else if (/shrub|flower|hedge/.test(n)) { const blob = tpl[n + '_1'].filter(p => p.src.name === 'hedge').map(p => { const g = p.geometry.clone(); g.scale(1.22, 1.22, 1.22); return { ...p, geometry: g }; }); tpl[n + '_b'] = blob; family(n, tpl, P[n], [[n + '_0', n === 'hedge' ? 19 : 26, true], [n + '_1', 48, true], [n + '_b', n === 'hedge' ? 420 : 260, false]]); } else family(n, tpl, P[n], [[n + '_0', /^lamp|umbrella|cabana/.test(n) ? 330 : 110, true]]); }
  await parkFleet(tpl,src);
  for (const k of new Set(T.cars.map(c => c[0]))) { const c = T.cars.filter(c => c[0] === k), l = c.flatMap(c => [c[1], .015, c[2], c[3], 1]), col = new Float32Array(c.length * 3), q = new THREE.Color(); c.forEach((c, i) => q.setHex(c[4]).toArray(col, i * 3)); family(k, tpl, l, [[k + '_0', touch ? 12 : 16, true], [k + '_1', touch ? 43 : 56, true], [k + '_2', 700, true]], col); }
  { // soft dark patch where each car meets the road
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 64); x.filter = 'blur(6px)'; x.fillStyle = '#fff'; x.fillRect(16, 13, 96, 38); const t = new THREE.CanvasTexture(c), g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0, alphaMap: t, transparent: true, opacity: .78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), T.cars.length); T.cars.forEach((q, i) => { dummy.compose(vv.set(q[1], .028, q[2]), qq.setFromAxisAngle(YY, q[3]), sv.set(models[q[0]][1]*1.23, 1, 2.83)); im.setMatrixAt(i, dummy); }); im.frustumCulled = false; im.name = 'carShade'; scene.add(im);
    const contacts = new THREE.InstancedMesh(g,im.material,T.cars.length*4);
    let wheelIndex=0;
    for(const [kind,x,z,angle] of T.cars){
      const [,length,base]=models[kind]; const car={L:length,W:1.96,ax:[length*(1-base)/2,length*(1+base)/2]};
      for(const a of car.ax) for(const sign of [-1,1]){
        qq.setFromAxisAngle(YY,angle);
        vv.set(a-car.L/2,.029,sign*(car.W/2-.16)).applyQuaternion(qq);
        vv.x+=x; vv.z+=z;
        contacts.setMatrixAt(wheelIndex++,dummy.compose(vv,qq,sv.set(.6,1,.61)));
      }
    }
    scene.add(contacts); }
  signage(); fountains(); blades = makeBlades(); scene.add(blades); staticG.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); }); resize(); place([19.4, 183, 21, 5, 120]); apply('day'); nearShadow(); film.render(scene, cam); choose(); ready = true; for (const b of ['#enter', '#tourGo']) $(b).disabled = false; txt.textContent = 'ابدأ الجولة'; window.__c.ready=true; if(pending||location.hash==='#type-u'){ $('.switch').textContent='شقة Type U';enterUnit() } }

// ------------------------------------------------------------------ moving about
let walls = null, wallsW = 0, wallsH = 0, yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, target = null, dirty = 3, fly = false; const EYE = 1.74, pos = new THREE.Vector3(19.4, EYE, 183), vel = new THREE.Vector2(), keys = new Set(), joy = { x: 0, y: 0 };
const solid = (x, z) => { const i = Math.floor((x - X0) / BW * wallsW), j = Math.floor((z - Z0) / BH * wallsH); return i < 0 || j < 0 || i >= wallsW || j >= wallsH ? 1 : walls[j * wallsW + i]; }, blocked = (x, z) => { for (let a = 0; a < 8; a++) if (solid(x + Math.cos(a * .785) * .3, z + Math.sin(a * .785) * .3)) return true; return false; };
function step(dx, dz) { const n = Math.ceil(Math.hypot(dx, dz) / .1) || 1; let ok = false; for (let i = 0; i < n; i++) { const x = pos.x + dx / n, z = pos.z + dz / n; if (fly || !blocked(x, z) || blocked(pos.x, pos.z)) { pos.x = x; pos.z = z; ok = true; } else if (!blocked(x, pos.z)) { pos.x = x; ok = true; } else if (!blocked(pos.x, z)) { pos.z = z; ok = true; } } if (fly) { pos.x = Math.max(X0, Math.min(X1, pos.x)); pos.z = Math.max(Z0, Math.min(Z1 + 120, pos.z)); } return ok; }
const near = () => { let b = null, d = 1e9; for (const q of T.blocks) { const [u, v] = rotP(pos.x - q.x, pos.z - q.z, -q.r), e = Math.hypot(Math.max(0, Math.abs(u) - q.l / 2), Math.max(0, Math.abs(v) - q.w / 2)); if (e < d) { d = e; b = q; } } return [b, d]; }; let where = '';
function sync() { cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0); locateUnit(); you.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${pos.z.toFixed(1)}) rotate(${(-yaw * 57.2958 - 90).toFixed(1)})`); const s = stops.filter(s => !s.up && !s.link).map(s => [s, Math.hypot(s.pin[0] - pos.x, s.pin[2] - pos.z)]).sort((a, b) => a[1] - b[1])[0], [b, d] = near(), n = fly ? 'الكومباوند من فوق' : s && s[1] < 34 && s[1] < d + 14 ? s[0].t : d < 26 ? 'عمارة ' + b.id : 'الكومباوند'; if (n !== where) { where = n; $('#room strong').textContent = n; $('#room span').textContent = fly ? 'دوس على أي مكان وانزل فيه' : ''; } for (const k in bl) bl[k].classList.toggle('here', !fly && d < 26 && k === b.id); dirty = Math.max(dirty, 2); }
function place(s) { const h = s[5]; setFly(!!h); pos.set(s[0], h || EYE, s[1]); if (!h) for (let r = 0; r < 14 && blocked(pos.x, pos.z); r += .5) for (let a = 0; a < 12 && blocked(pos.x, pos.z); a++) { const x = s[0] + Math.cos(a * .5236) * r, z = s[1] + Math.sin(a * .5236) * r; if (!blocked(x, z)) { pos.x = x; pos.z = z; } } tYaw = yaw = Math.atan2(pos.x - s[2], pos.z - s[4]); tPitch = pitch = Math.atan2(s[3] - pos.y, Math.hypot(s[2] - pos.x, s[4] - pos.z)); target = null; vel.set(0, 0); sel.x = 1e9; film.ssr.histOn.value = 0; if (walls) swim.x = 1e9; sync(); }
function setFly(v) { fly = v; body.classList.toggle('is-fly', v); $('#fly').setAttribute('aria-pressed', v); $('#fly').textContent = v ? 'انزل الأرض' : 'من فوق'; }
const fade = f => { $('#fade').classList.add('on'); setTimeout(() => { f(); sync(); requestAnimationFrame(() => requestAnimationFrame(() => $('#fade').classList.remove('on'))); }, 290); };
let howT; const hint = (t, ms = 7000) => { const h = $('#how'); h.textContent = t; h.classList.add('on'); clearTimeout(howT); howT = setTimeout(() => h.classList.remove('on'), ms); };
function walk() { if (walking) return; walking = true; body.classList.replace('is-plan', 'is-walk'); scrollTo(0, 0); canvas.focus({ preventScroll: true }); hint(touch ? 'اسحب عشان تبص حواليك. الدايرة تمشّيك، أو دوس على الأرض.' : 'اسحب بالماوس عشان تبص. امشي بالأسهم أو WASD، وShift يسرّعك.'); }
function sheet() { walking = false; keys.clear(); target = null; ui.close(); ui.shut(); body.classList.replace('is-walk', 'is-plan'); $('#enter').textContent = 'ارجع مكانك'; }
const view = s => { const f = () => place(s); if (walking) fade(f); else { f(); walk(); } }, face = (x, y, z) => { const a = Math.atan2(pos.x - x, pos.z - z); target = null; tYaw = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); tPitch = Math.atan2(y - pos.y, Math.hypot(x - pos.x, z - pos.z)); };
function visit(b) { if (!ready) return; ui.close(); const [nx, nz] = b.out, [dx, dz] = b.door; let best = null; for (const room of [10, 6]) for (const d of [24, 20, 28, 16, 13, 34, 10]) for (const l of [9, -9, 15, -15, 3, -3, 21, -21]) { const x = dx + nx * d - nz * l, z = dz + nz * d + nx * l; if (blocked(x, z) || best || !clearOf(x, z, b, room)) continue; let ok = true; for (let t = .06; t < .97 && ok; t += .05) { const u = x + (dx + nx * .6 - x) * t, v = z + (dz + nz * .6 - z) * t; if (!clearOf(u, v, b, .3)) ok = false; } if (ok && !best) best = [x, z]; } if (!best) best = [dx + nx * 11, dz + nz * 11]; view([...best, b.x + nx * b.w * .3, 6.4, b.z + nz * b.w * .3]); }
// is a point at least m metres from every other block?
function clearOf(x, z, own, m) { for (const q of T.blocks) { if (q === own) continue; const [u, v] = rotP(x - q.x, z - q.z, -q.r); if (Math.abs(u) < q.l / 2 + m && Math.abs(v) < q.w / 2 + m) return false; } return true; }
const ui = makeUI({ T, cam, pos, view, face }, { stops, more, heads: ['السكن والطبيعة', 'الخدمات'], range: () => fly ? [30, 620] : [7, 95] });
$('#enter').onclick = walk; $('#tourGo').onclick = () => { if (ready) ui.play(); }; $('#bigPlan').onclick = sheet; $('#fly').onclick = () => { if (!ready) return; ui.close(); if (fly) land(pos.x - Math.sin(yaw) * 60, pos.z - Math.cos(yaw) * 60); else { const s = Math.sin(yaw), c = Math.cos(yaw); fade(() => place([pos.x + s * 70, pos.z + c * 70, pos.x - s * 25, 0, pos.z - c * 25, 62])); } }; const land = (x, z) => fade(() => { const y = yaw; for (const q of T.blocks) { const [u, v] = rotP(x - q.x, z - q.z, -q.r), a = q.l / 2 + 5, b = q.w / 2 + 5; if (Math.abs(u) < a && Math.abs(v) < b) { const [p, k] = a - Math.abs(u) < b - Math.abs(v) ? [Math.sign(u || 1) * a, v] : [u, Math.sign(v || 1) * b], [m, n] = rotP(p, k, q.r); x = q.x + m; z = q.z + n; } } place([x, z, x - Math.sin(y) * 10, 2.2, z - Math.cos(y) * 10]); });
for (const b of document.querySelectorAll('#mood [data-m]')) b.onclick = () => setMode(b.dataset.m); $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
addEventListener('keydown', e => { if (suite.open || !walking) return; if (e.code === 'Escape') return ui.listOpen() ? ui.shut() : ui.isOpen() ? ui.close() : sheet(); if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { if (e.target.closest?.('#plan, #list')) return; ui.stop(); keys.add(e.code); target = null; e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null; canvas.addEventListener('pointerdown', e => { ui.stop(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, t: performance.now() }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); canvas.focus({ preventScroll: true }); }); canvas.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.d += Math.abs(dx) + Math.abs(dy); const k = touch ? .0052 : .0034; tYaw += dx * k; tPitch = Math.max(-1.45, Math.min(1.3, tPitch + dy * k)); });
const ray = new THREE.Raycaster(); canvas.addEventListener('pointerup', e => { if (drag?.id !== e.pointerId) return; if (drag.d < 7 && performance.now() - drag.t < 450) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const d = ray.ray.direction; if (d.y < -.04) { const t = pos.y / -d.y, x = pos.x + d.x * t, z = pos.z + d.z * t; if (fly) { ui.close(); land(x, z); } else { const m = Math.min(1, 26 / t); target = { x: pos.x + d.x * t * m, z: pos.z + d.z * t * m }; } } } drag = null; canvas.classList.remove('drag'); }); canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); target = null; if (fly) { pos.y = Math.max(14, Math.min(260, pos.y * (1 + Math.sign(e.deltaY) * .08))); sync(); } else vel.y += -Math.sign(e.deltaY) * 1.6; }, { passive: false });
const st = $('#stick'), nub = st.firstElementChild, sj = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; nub.style.transform = `translate(${x * 36}px,${y * 36}px)`; target = null; }; st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); sj(e); }); st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) sj(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { joy.x = joy.y = 0; nub.style.transform = ''; });
function resize() { if(suite.open)return; const r = dpr = renderScale(); const w = innerWidth, h = innerHeight; ren.setPixelRatio(r); film.size(Math.floor(w * r), Math.floor(h * r)); ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 72 : 56; cam.updateProjectionMatrix(); sel.x = 1e9; dirty = 3; } addEventListener('resize', () => resize());
function prepare() { dome.position.copy(cam.position); if (blades) { blades.visible = !fly; blades.material.uniforms.eye.value.copy(cam.position); } if (!fly && Math.hypot(pos.x - swim.x, pos.z - swim.z) > 16) { nearShadow(); return; } if (fly && swim.x > 1e8) { nearShadow(); return; } if (shadowOn) { shadowOn = false; sel.x = 1e9; } const m = fly ? 4 : 1.1; if (Math.hypot(sel.x - cam.position.x, sel.z - cam.position.z, sel.y - cam.position.y) > m || Math.abs(sel.yaw - cam.rotation.y) + Math.abs((sel.pit || 0) - cam.rotation.x) > .1) choose(); if (blades && sun.shadow.map) { const b = blades.material.uniforms; b.shT.value = sun.shadow.map.depthTexture || sun.shadow.map.texture; b.shM.value.copy(sun.shadow.matrix); } }
let last = performance.now(), wet = 0;
function frame(now) { requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.06, raw / 1000); last = now; if (!ready || !walking || suite.open) return;
  let fx = joy.x, fy = -joy.y; const K = c => keys.has(c); if (K('KeyW') || K('ArrowUp')) fy = 1; if (K('KeyS') || K('ArrowDown')) fy = -1; if (K('KeyD')) fx = 1; if (K('KeyA')) fx = -1; if (K('ArrowLeft') || K('KeyQ')) tYaw += 1.6 * dt; if (K('ArrowRight') || K('KeyE')) tYaw -= 1.6 * dt; const run = (K('ShiftLeft') || K('ShiftRight') ? 2.6 : 1) * (fly ? 9 : 1), l = Math.hypot(fx, fy), e = 1 - Math.exp(-dt * 7), sp = 3.6 * run; vel.x += (fx / Math.max(1, l) * sp - vel.x) * e; vel.y += (fy / Math.max(1, l) * sp - vel.y) * e; let moving = false;
  if (target) { const dx = target.x - pos.x, dz = target.z - pos.z, d = Math.hypot(dx, dz); if (d < .15) target = null; else { const s = Math.min(d, 5.2 * dt * Math.min(1, d * .8 + .15)); if (!step(dx / d * s, dz / d * s)) target = null; moving = true; } } else if (vel.lengthSq() > 4e-4) { const s = Math.sin(yaw), c = Math.cos(yaw); step((vel.x * c - vel.y * s) * dt, (-vel.x * s - vel.y * c) * dt); moving = true; } else vel.set(0, 0);
  const q = 1 - Math.exp(-dt * 15); if (Math.abs(tYaw - yaw) + Math.abs(tPitch - pitch) > 1e-4) { yaw += (tYaw - yaw) * q; pitch += (tPitch - pitch) * q; moving = true; } if (moving) sync(); ui.frame('C');
  const live = !moving && !fly && T.jets.some(j => Math.hypot(j[0] - pos.x, j[2] - pos.z) < 30) && now - wet > 60; if (moving || live) U.time.value += Math.min(.1, (now - wet) / 1000); if (moving || live) wet = now; if (live) dirty = Math.max(dirty, 1);
  if (dirty <= 0 && film.ok && film.n < 20) { dirty = 0; prepare(); film.render(scene, cam, film.n > 0); } else if (dirty > 0) { dirty--; prepare(); film.render(scene, cam); } }
window.__c = { ready: false, look: s => { place(s); if (!walking) walk(); }, mood: m => { if (m !== mode) apply(m); }, draw: (n = 12) => { prepare(); film.render(scene, cam); prepare(); film.render(scene, cam); for (let i = 1; i < n; i++) film.render(scene, cam, true); dirty = 0; }, fps: (n = 4) => { const gl = ren.getContext(), b = new Uint8Array(4), f = () => { film.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); }; resize(); prepare(); prepare(); f(); const a = performance.now(); for (let i = 0; i < n; i++) f(); return +((performance.now() - a) / n).toFixed(1); }, info: () => { ren.info.autoReset = false; ren.info.reset(); ren.setRenderTarget(null); ren.render(scene, cam); const r = { ...ren.info.render }; ren.info.autoReset = true; return r; }, ui, ren, scene, cam, pos, blocked, stops, film, U, groups, MODES };
requestAnimationFrame(frame); load().catch(e => { console.error(e); window.stuck('الكومباوند ما اتحمّلش. لو فاتح الملف مباشرة، شغّله من ملف "شغّل الجولة".'); });
