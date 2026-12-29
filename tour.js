import {loadInteriors,furnish} from './interiors.js';
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { Reflector } from './vendor/Reflector.js';
import { Film, makeGrass } from './look.js?12';
import { makeUI } from './ui.js?8';

const $ = s => document.querySelector(s), body = document.body, touch = matchMedia('(pointer: coarse)').matches;
const EYE = 1.62, R = .2, SPEED = 1.9;
const T = await (await fetch('model/tour.json', { cache: 'no-cache' })).json();
const inR = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;

// where you stand and what you look at when you pick a room on the plan
const SPOT = {
  Lobby: [13.7, 9.1, 13.7, 1.55, 7], Living: [10.75, 4.35, 13.5, 1.05, 1.2], Corridor: [9.5, 3.74, 4, 1.4, 3.74], Bedroom2: [5.3, 2.72, 2.6, 1.0, 1.2],
  Bedroom3: [7.35, 2.72, 9.6, 1.0, 1.1], Master: [3.75, 3.72, .8, .95, 5.6], Dressing: [1.9, 7.25, .4, 1.25, 8.1], MasterWC: [2.72, 7.72, 3.95, 1.0, 8.35],
  Bath: [5.5, 4.75, 4.7, 1.1, 6.6], Kitchen: [8.2, 4.8, 6.75, 1.05, 6.75], GuestWC: [10.4, 7.85, 9.0, 1.05, 8.4], Terrace: [1.35, 2.82, .9, 1.25, -4], Garden: [6, -11.2, 1.6, 1.7, -30],
};
const ALL = Object.keys(T.rooms), SEE = { // rooms that can be visible from each room (walls hide the rest)
  Bedroom2: ['Bedroom2', 'Corridor', 'Bath', 'Kitchen', 'Garden', 'Terrace'], Bedroom3: ['Bedroom3', 'Corridor', 'Kitchen', 'Bath', 'Garden'],
  Master: ['Master', 'Corridor', 'Living', 'Dressing', 'MasterWC', 'Terrace', 'Garden', 'Out', 'Bath', 'Kitchen'], Dressing: ['Dressing', 'Master', 'MasterWC', 'Terrace', 'Garden', 'Out'], MasterWC: ['MasterWC', 'Dressing', 'Master', 'Garden', 'Out'],
  Bath: ['Bath', 'Corridor', 'Bedroom2', 'Garden', 'Out'], Kitchen: ['Kitchen', 'Corridor', 'Bedroom3', 'Bedroom2', 'Garden', 'Out'], GuestWC: ['GuestWC', 'Living', 'Garden', 'Out'], Lobby: ['Lobby', 'Living', 'Garden', 'Corridor'], Garden: ['Garden', 'Out', 'Terrace', 'Living', 'Bedroom2', 'Bedroom3', 'Master', 'Corridor'], Terrace: ['Terrace', 'Garden', 'Out', 'Master', 'Dressing'],
};

// ------------------------------------------------------------------ plan drawing
const svg = $('#planSvg'), NS = 'http://www.w3.org/2000/svg';
const el = (n, a, p = svg) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const VB = { home: '-.15 -2.3 14.95 12.1', park: '-24 -47 58 58' }; svg.setAttribute('viewBox', VB.home);
const clip = el('clipPath', { id: 'ink' }), ink = el('rect', { id: 'inkIn', x: -1, y: -1, width: 1.5, height: 12 }, clip); 
{ const M = T.map, P = p => 'M' + p.map(q => q.join(' ')).join('L'), b = M.bounds; el('rect', { x: b[0], y: b[1], width: b[2] - b[0], height: -b[1], class: 'green' }); el('rect', { x: b[0], y: -.01, width: 2.02 - b[0], height: 1.67, class: 'green' }); for (const r of M.blocks) el('rect', { x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1], class: 'block' }); for (const r of M.paths) el('path', { d: P(r.p), class: 'path', 'stroke-width': r.w }); el('path', { d: P(M.plaza) + 'Z', class: 'plaza' }); for (const p of M.pools) el('path', { d: P(p) + 'Z', class: 'pool' }); }
const G = el('g', {}), wallsG = el('g', {}, G); const rect = (r, c, p = G) => el('rect', { x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1], class: c }, p);
for (const c of T.colliders) if (c[3] > 1.2 && c[0] > -.2 && c[2] < 14.8 && !T.walls.some(w => c[0] >= w[0] - .01 && c[2] <= w[2] + .01 && c[1] >= w[1] - .01 && c[3] <= w[3] + .01)) rect(c, 'furn', wallsG);
const mask = el('mask', { id: 'cut', maskUnits: 'userSpaceOnUse', x: -1, y: -1, width: 17, height: 12 }); el('rect', { x: -1, y: -1, width: 17, height: 12, fill: '#fff' }, mask);
const wg = el('g', { mask: 'url(#cut)' }, wallsG); for (const w of T.walls) rect(w, 'wall', wg);
for (const o of T.openings) {
  const r = o.r; if (o.kind === 'window' || o.kind === 'slider') rect(r, 'win', wallsG); else el('rect', { x: r[0] - .001, y: r[1] - .001, width: r[2] - r[0] + .002, height: r[3] - r[1] + .002, fill: '#000' }, mask);
  if (o.hinge) { const [hx, hz] = o.hinge, L = Math.max(r[2] - r[0], r[3] - r[1]), ax = r[2] - r[0] > r[3] - r[1], ex = ax ? (hx > (r[0] + r[2]) / 2 ? hx - L : hx + L) : hx, ez = ax ? hz : (hz > (r[1] + r[3]) / 2 ? hz - L : hz + L), px = hx + o.dir[0] * L, pz = hz + o.dir[1] * L, cr = (px - hx) * (ez - hz) - (pz - hz) * (ex - hx); el('path', { d: `M${hx} ${hz}L${px} ${pz}A${L} ${L} 0 0 ${cr > 0 ? 1 : 0} ${ex} ${ez}`, class: 'swing' }, wallsG); }
}
const you = el('g', { id: 'you' }); el('path', { d: 'M0 0L1.5 -.95A1.78 1.78 0 0 1 1.5 .95Z' }, you); el('circle', { r: .24 }, you);
const zones = {}, short = { Living: 'المعيشة والطعام', Lobby: 'مدخل العمارة', Dressing: 'الملابس', MasterWC: 'حمام خاص', GuestWC: 'دورة مياه', Master: 'النوم الرئيسية' };
const m2 = v => v.toFixed(2), DIM = { Kitchen: [3.7, 3], Terrace: [2, 1.4] }, size = k => { const r = T.rooms[k].r, d = DIM[k] || [r[2] - r[0], r[3] - r[1]]; return `${m2(d[0])} × ${m2(d[1])}`; };
for (const [k, r] of Object.entries(T.rooms)) {
  const z = zones[k] = rect(k === 'Garden' ? [r.r[0], r.r[1], r.r[2], 0] : r.r, k === 'Garden' ? 'rm park' : 'rm', svg); z.setAttribute('tabindex', 0); z.setAttribute('role', 'button'); z.setAttribute('aria-label', r.ar);
  z.onclick = () => go(k); z.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(k); } };
  if (k === 'Garden') { el('text', { x: 7.4, y: -1.35, 'font-size': .5 }, svg).textContent = 'الجاردن والكومباوند'; continue; }
  const cx = (r.r[0] + r.r[2]) / 2, cy = (r.r[1] + r.r[3]) / 2, w = r.r[2] - r.r[0], fs = Math.min(.44, w / (k === 'Corridor' ? 9 : 5)); const t = el('text', { x: cx, y: cy + .08, 'font-size': fs }, svg); t.textContent = short[k] || r.ar;
  if (k !== 'Lobby') el('text', { x: cx, y: cy + .36, class: 'dim' }, svg).textContent = size(k);
}

// ------------------------------------------------------------------ renderer
const canvas = $('#view'), ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
ren.toneMapping = THREE.AgXToneMapping;
// Use the same render scale for walking, turning and still views.
const renderScale = () => Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
let dpr = renderScale(); ren.setPixelRatio(dpr); const film = new Film(ren); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; body.classList.replace('is-walk', 'is-plan'); window.stuck('كارت الشاشة وقف العرض عشان الذاكرة. اقفل البرامج التقيلة وجرّب تاني.'); });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.05, 180); cam.rotation.order = 'YXZ';
scene.background = new THREE.Color(0x0d2a22);
const skyMat = new THREE.ShaderMaterial({ uniforms: { dusk: { value: 0 }, night: { value: 0 }, s0: { value: null }, s1: { value: null }, s2: { value: null } }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
uniform float dusk, night; uniform sampler2D s0, s1, s2; vec3 pano(sampler2D t, vec3 v, float r){ return texture2D(t, vec2(fract(atan(v.z, v.x) / 6.2831853 + .5 + r), 1. - clamp(acos(clamp(v.y, -1., 1.)) / 3.14159265 / .5391, .002, .998))).rgb; }
float star(vec3 v){vec3 p=v*150.;vec3 i=floor(p);float r=fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5);return r>.9955?smoothstep(.55,.05,length(fract(p)-.5))*(r-.9955)*220.:0.;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 p=v.xz/(y+.18)*1.4;float f=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.14+n(p*9.)*.08;vec3 c=pano(s0,v,.273);float cl=dot(c,vec3(.33));c=mix(vec3(cl),c,.82)*(1.15+1.9*cl*cl);vec3 s=pano(s1,v,.472);s=s*vec3(1.12,.92,.86)*(.62+1.5*dot(s,vec3(.33)));vec3 k=mix(vec3(.050,.055,.10),vec3(.008,.014,.045),smoothstep(0.,.5,y));vec3 md=normalize(vec3(-.62,.42,-.66));float m=dot(v,md);float mw=exp(-pow(dot(v,normalize(vec3(.62,.35,.45)))*3.2,2.))*n(v.xy*7.+v.z*5.)*n(v.zy*19.);k+=vec3(star(v))*vec3(.9,.95,1.)*smoothstep(.0,.2,y)+mw*vec3(.05,.055,.085)*smoothstep(.1,.4,y);k+=max(vec3(0.),pano(s2,v,.1)-vec3(.115))*vec3(.42,.50,.80)*smoothstep(.16,.5,y);k+=vec3(.25,.3,.4)*pow(max(m,0.),260.)*.6;k=mix(k,vec3(1.5,1.45,1.3)*(.72+.4*n(v.xy*90.)),smoothstep(.99935,.99955,m));k+=vec3(.05,.05,.07)*smoothstep(.55,.85,f)*smoothstep(.02,.25,y)*(.3+pow(max(m,0.),6.)*2.);c=mix(mix(c,s,dusk),k,night);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
const dome = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 16), skyMat); dome.position.set(7, 0, 0); dome.name = 'Sky'; scene.add(dome);

// Baked light replaces three's diffuse light. Reflections come from one probe per room, corrected to the room's box.
const lmLoad = async f => { const t = await new THREE.TextureLoader().loadAsync('model/' + f + '?v=' + T.v); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; return t; };
let lmTex, lmLamp, grassT, poolT; const skyLoad = async (f, k) => { const t = await new THREE.TextureLoader().loadAsync('model/' + f + '?v=' + T.v); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; skyMat.uniforms[k].value = t; };
const lmReady = Promise.all([lmLoad('lightmap.png'), lmLoad('lightmap-lamps.png'), lmLoad('lawn.png'), lmLoad('lawn-lamps.png'), lmLoad('lawn-mask.png'), lmLoad('pools.png').then(t => { poolT = t; }), skyLoad('sky0.jpg', 's0'), skyLoad('sky1.jpg', 's1'), skyLoad('sky2.jpg', 's2')]).then(a => { [lmTex, lmLamp] = a; grassT = a.slice(2, 5); });
// daylight colour, indoor lamps, outdoor lamps, exposure, sky
const MODES = {
  day: { calm: 1, sun: [1, 1.03, 1.08], lamp: .12, out: 0, win: .05, exp: 1.25, dusk: 0, night: 0 },
  dusk: { calm: 0, sun: [.30, .165, .095], lamp: 1, out: .75, win: .6, exp: 1.12, dusk: 1, night: 0 },
  night: { calm: 0, sun: [.0075, .0125, .028], lamp: 1, out: 1, win: 1, exp: .92, dusk: 0, night: 1 },
};
const uCalm = { value: 0 }; // direct sun indoors is softened by day so fabric keeps its detail
const uSun = { value: new THREE.Color(1, 1, 1) }, uIn = { value: new THREE.Vector3() }, uOut = { value: new THREE.Vector3() }, uSunOut = { value: new THREE.Color(1, 1, 1) }; // lamps get a last warm push here
const FRAG = `
#if defined( RE_IndirectDiffuse )
  vec3 baked = bakedLight();
  #ifdef USE_ENVMAP
    vec3 gN = inverseTransformDirection( normalize( vBakeN ) * faceDirection, viewMatrix );
    float envG = dot( textureCubeUV( envMap, gN, 1.0 ).rgb, vec3( .3333 ) ) + .0004;
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 bN = inverseTransformDirection( geometryNormal, viewMatrix );
      float envB = dot( textureCubeUV( envMap, bN, 1.0 ).rgb, vec3( .3333 ) ) + .0004;
      baked *= clamp( envB / envG, .5, 1.5 ) * clamp( 1. - 1.1 * ( 1. - dot( bN, gN ) ), .5, 1. );
    #endif
    #ifdef FUZZ
      baked *= 1. + FUZZ * pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), 2.5 );
    #endif
    iblIrradiance += baked * PI;
    vec3 rv = reflect( - geometryViewDir, geometryNormal );
    rv = inverseTransformDirection( normalize( mix( rv, geometryNormal, material.roughness * material.roughness ) ), viewMatrix );
    #ifdef BOXED
      vec3 q = ( mix( boxMin, boxMax, step( 0., rv ) ) - vWPos ) / ( rv + sign( rv ) * 1e-4 + 1e-6 );
      float bd = min( min( q.x, q.y ), q.z );
      if ( bd > 0. ) rv = normalize( vWPos + rv * bd - probe );
    #endif
    vec3 mirror = textureCubeUV( envMap, rv, material.roughness ).rgb;
    #ifdef GLOSS
      if ( histOn > .5 ) { // what is really standing on this surface
        vec3 rd = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix ); float a0 = .02, a1 = .02, hit = 0.; vec2 hu = vec2( 0. );
        for ( int i = 1; i <= 14; i ++ ) { float f = ( float( i ) - 1. + histTurn ) / 14.; a1 = .02 + REACH * f * f; vec4 q = histVP * vec4( vWPos + rd * a1, 1. ); vec2 u = q.xy / q.w * .5 + .5; if ( q.w < .05 || u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1. ) break; float g = q.w - textureLod( hist, u, 0. ).a; if ( g > .012 && g < .10 + ( a1 - a0 ) * 1.6 ) { hit = 1.; break; } a0 = a1; }
        if ( hit > .5 ) { for ( int i = 0; i < 4; i ++ ) { float m = ( a0 + a1 ) * .5; vec4 q = histVP * vec4( vWPos + rd * m, 1. ); if ( q.w > textureLod( hist, q.xy / q.w * .5 + .5, 0. ).a + .012 ) a1 = m; else a0 = m; } vec4 q = histVP * vec4( vWPos + rd * a1, 1. ); hu = q.xy / q.w * .5 + .5; vec2 e = smoothstep( vec2( 0. ), vec2( .09 ), hu ) * smoothstep( vec2( 0. ), vec2( .09 ), 1. - hu ); float lod = clamp( log2( 1. + a1 * material.roughness * material.roughness * 260. ), 0., 5. ); mirror = mix( mirror, textureLod( hist, hu, lod ).rgb, e.x * e.y * ( 1. - smoothstep( REACH * .6, REACH, a1 ) ) * smoothstep( .62, .4, material.roughness ) ); }
      }
    #endif
    float occ = clamp( dot( baked, vec3( .3333 ) ) / envG, 0., 1. );
    radiance += mirror * mix( 1., occ, .75 );
  #else
    iblIrradiance += baked * PI;
    material.diffuseColor = diffuseColor.rgb;
  #endif
#endif`;
// Looking into water: bend the view ray, find where it meets the tiled floor, tint it by the distance travelled, light it with moving caustics.
const WATER = `uniform float time; uniform sampler2D poolT;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float caus(vec2 p){ p = mod(p * 1.9, 6.2831853) - 250.; vec2 i = p; float c = 1., t = time * .55 + 20.; for (int n = 0; n < 4; n++) { float w = t * (1. - 3.5 / float(n + 1)); i = p + vec2(cos(w - i.x) + sin(w + i.y), sin(w - i.y) + cos(w + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + w) / .005), p.y / (cos(i.y + w) / .005))); } c = 1.17 - pow(c / 4., 1.4); return pow(abs(c), 8.); }
vec2 wave(vec2 q, float t){ vec2 g = vec2(0.); float a = 1., f = 2.1; for (int i = 0; i < 6; i++) { float an = float(i) * 2.399 + .6; vec2 d = vec2(cos(an), sin(an)); float ph = dot(q, d) * f + t * sqrt(f) * 1.9 + a * dot(g, d) * .6; g += d * cos(ph) * a; a *= .74; f *= 1.72; } return g; }
float edge(vec2 p){ return texture2D(poolT, vec2((p.x + 22.) / 54., (p.y + 45.) / 45.)).r * 2.5; }
float deep(float e){ return .22 + 1.05 * smoothstep(.0, 1.5, e); }
vec3 basin(vec3 P, vec3 eye, out vec3 N, out vec3 glow){ vec3 V = normalize(P - eye); float far = length(P - eye); vec2 g = wave(P.xz, time) * .020 / (1. + far * .05); N = normalize(vec3(g.x, 1., g.y)); vec3 R = refract(V, N, .752);
  float e = edge(P.xz), D = deep(e), k; vec2 h = P.xz; for (int i = 0; i < 3; i++) { k = D / max(.25, -R.y); h = P.xz + R.xz * k; float eh = edge(h); D = mix(D, deep(eh), .7); } float eh = edge(h); bool wall = eh < .02;
  vec2 tl = (wall ? vec2(h.x + h.y, D) : h) / .05, id = floor(tl), q = abs(fract(tl) - .5); float w = max(fwidth(P.x), fwidth(P.z)) * 20. * (1. + k * .3), fade = clamp(1.4 - w * 1.6, 0., 1.), jn = smoothstep(.5, .5 - max(.07, w), max(q.x, q.y)); vec3 t0 = mix(vec3(.30, .55, .56), vec3(.52, .76, .74), hsh(id)); t0 = mix(t0, vec3(.16, .40, .47), step(.88, hsh(id + 7.))); vec3 tile = mix(vec3(.40, .64, .64), t0 * mix(vec3(.78), vec3(1.), jn), fade);
  float ca = min(caus(h * .8), 1.8), path = k + D * .8; vec3 ab = exp(-vec3(.95, .14, .10) * path); glow = tile * ab * (.45 + 2.2 * exp(-eh * 1.5)) * (.75 + .5 * ca); return tile * ab * (.62 + .85 * ca) * (.75 + .25 * smoothstep(0., .5, eh)); }`;
const OUTDOOR = new Set(['Garden', 'Out', 'Terrace']);
function patch(m, kind, box) {
  m.defines = { ...m.defines, [kind]: 1 }; if (box) m.defines.BOXED = 1; const fz = /^throw/.test(m.name) ? '1.1' : /^(boucle|linen|drape|towel|rug|bed)/.test(m.name) ? '.75' : 0, vary = /^(grass|stucco|facade|curb|paving|pavers|kerb|coping|hedge)$/.test(m.name), water = m.name === 'water'; const gl = { stoneFloor: .55, marble: .42, oakFloor: .72, water: 1 }[m.name]; if (gl) { m.defines.GLOSS = gl.toFixed(2); m.defines.REACH = m.name === 'water' ? '30.' : '3.4'; } if (fz) m.defines.FUZZ = fz; m.customProgramCacheKey = () => [kind, !!box, fz, vary, water, gl].join();
  m.onBeforeCompile = s => {
    if (m.defines.GLOSS) { Object.assign(s.uniforms, film.ssr); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D hist; uniform mat4 histVP; uniform float histOn, histTurn;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (water ? '' : 'roughnessFactor *= float(GLOSS);')); }
    Object.assign(s.uniforms, { bakeMap: { value: lmTex }, lampMap: { value: lmLamp }, uSun: OUTDOOR.has(m.userData.room) ? uSunOut : uSun, uLamp: OUTDOOR.has(m.userData.room) ? uOut : uIn, bakeMax: { value: T.bmax }, uCalm: OUTDOOR.has(m.userData.room) ? { value: 0 } : uCalm, boxMin: { value: box?.min }, boxMax: { value: box?.max }, probe: { value: box?.pos } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; centroid varying vec3 vBakeN;\n#ifdef BAKE_MAP\nattribute vec2 uv1; centroid varying vec2 vBakeUv;\n#else\nattribute vec4 _light, _lamp; centroid varying vec3 vBake, vLamp;\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vBakeN = transformedNormal;\n#ifdef BAKE_MAP\nvBakeUv = uv1;\n#else\nvBake = _light.rgb; vLamp = _lamp.rgb;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; centroid varying vec3 vBakeN; uniform vec3 boxMin, boxMax, probe; uniform float bakeMax, uCalm; vec3 calm( vec3 c ) { float m = max( c.r, max( c.g, c.b ) ), o = m - .9; return uCalm < .001 || o <= 0. ? c : c * mix( 1., ( .9 + o / ( 1. + o / 1.1 ) ) / m, uCalm ); }\n#ifdef BAKE_MAP\ncentroid varying vec2 vBakeUv; uniform sampler2D bakeMap, lampMap; uniform vec3 uSun; uniform vec3 uLamp;\nvec3 bakedLight() { vec3 e = texture2D( bakeMap, vBakeUv ).rgb, l = texture2D( lampMap, vBakeUv ).rgb; return calm( e * e * e * bakeMax ) * uSun + l * l * l * uLamp * bakeMax; }\n#else\ncentroid varying vec3 vBake, vLamp; uniform vec3 uSun; uniform vec3 uLamp;\nvec3 bakedLight() { vec3 e = clamp( vBake, 0., 1. ), l = clamp( vLamp, 0., 1. ); return calm( e * e * e * bakeMax ) * uSun + l * l * l * uLamp * bakeMax; }\n#endif')
      .replace('#include <lights_fragment_maps>', FRAG);
    if (vary) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat vh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y);}').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vWPos.xz + vWPos.y * vec2(.7, .4); float v = vn(q * .45) * .5 + vn(q * 1.7) * .3 + vn(q * 6.) * .2; diffuseColor.rgb *= ' + (/grass|hedge/.test(m.name) ? '.62 + .78 * v' : '.88 + .24 * v') + '; }');
    if (water) { s.uniforms.time = uTime; s.uniforms.poolT = { value: poolT }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WATER).replace('#include <map_fragment>', 'vec3 wN, wGlow; diffuseColor.rgb = basin( vWPos, cameraPosition, wN, wGlow );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= wGlow;').replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( wN, 0. ) ).xyz );').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .03;'); }
  };
  return m;
}

const uTime = { value: 0 }; let grass;
const roomN = {}, mirrors = []; let door, doorT = 0, mats = [];
const boxOf = k => { const r = T.rooms[k]?.r; return r && k !== 'Terrace' && k !== 'Garden' ? { min: new THREE.Vector3(r[0], 0, r[1]), max: new THREE.Vector3(r[2], T.H, r[3]), pos: new THREE.Vector3((r[0] + r[2]) / 2, 1.35, (r[1] + r[3]) / 2) } : null; };
const PROBE = { Living: [11.3, 1.4, 4.3], Bath: [5.4, 1.4, 5.7], Kitchen: [7.9, 1.4, 5.7], MasterWC: [2.95, 1.4, 7.7], Dressing: [1.4, 1.4, 7.6], Terrace: [1, 1.5, 1.2], Garden: [4.5, 2.4, -17], Out: [6, 2.4, -6], Lobby: [13, 1.4, 8.6] };

const arrivalMode=new URLSearchParams(location.search).get('inside');
let pm, mode = ['day','dusk','night'].includes(arrivalMode)?arrivalMode:'day', lampsOn = true, stale = [], fadeMode = null; const env = {}, cur = {};
const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
function probe(k) { film.ssr.histOn.value = 0; const c = new THREE.CubeCamera(.05, 180, cubeRT), b = boxOf(k), tm = ren.toneMapping; c.position.set(...(PROBE[k] || b.pos.toArray())); ren.toneMapping = THREE.NoToneMapping; const g = glow?.visible; if (glow) glow.visible = false; const gv = grass?.visible; if (grass) grass.visible = false; show(k); for (const [m] of mirrors) m.visible = false; c.update(ren, scene); env[k] = pm.fromCubemap(cubeRT.texture, env[k] || null); ren.toneMapping = tm; if (glow) glow.visible = g; if (grass) grass.visible = gv; show(room || 'Lobby'); }
const EYES = { day: { Kitchen: 1.75, Bath: 1.7, MasterWC: 1.75, GuestWC: 1.8, Dressing: 1.5, Corridor: 1.5, Lobby: 1.6, Garden: .92, Terrace: .95 }, dusk: { Garden: 1.1 }, night: { Garden: 1.25, Terrace: 1.2, Kitchen: 1.1 } }; for (const [k, v] of Object.entries(T.day || {})) EYES.day[k] = v; let expK = 1, expB = 1; const eye = () => EYES[mode][room] || 1;
const goal = () => { const g = { ...MODES[mode] }; if (!lampsOn) g.lamp = 0; return g; };
function apply(g) { // g may be a blend of two moods
  uSun.value.setRGB(...g.sun); uSunOut.value.copy(uSun.value).multiplyScalar(.68); uIn.value.set(.92, .89, .83).multiplyScalar(g.lamp); uOut.value.set(1.05, .93, .74).multiplyScalar(g.out); expB = g.exp * (!lampsOn && mode === 'night' ? 2.6 : 1); ren.toneMappingExposure = expB * expK; uCalm.value = g.calm; skyMat.uniforms.dusk.value = g.dusk; skyMat.uniforms.night.value = g.night; Object.assign(cur, g);
  for (const m of mats) { const n = m.name, out = OUTDOOR.has(m.userData.room), b = m.userData.base; if (n === 'winLit') m.emissiveIntensity = b * g.win; else if (n === 'ledOut' || n === 'poolLed' || n === 'water') m.emissiveIntensity = b * g.out; else if (n === 'shade' || n === 'opal' || n === 'led' || n === 'spot') m.emissiveIntensity = b * (out ? g.out : g.lamp > .01 ? .35 + .65 * Math.min(1, g.lamp) : 0); }
  if (glow) { glow.material.uniforms.i.value.set(g.lamp > .5 ? g.lamp : 0, g.out); }
  dirty = 3;
}
function setMode(m, now) { mode = m; stale = Object.keys(roomN).filter(k => k !== room); stale.unshift(room || 'Lobby'); if (now) { apply(goal()); return; } fadeMode = { t: 0, a: { ...cur, sun: [...cur.sun] }, b: goal() }; body.dataset.mode = m; for (const b of document.querySelectorAll('#mood [data-m]')) b.setAttribute('aria-pressed', b.dataset.m === m); $('#lamps').setAttribute('aria-pressed', lampsOn); }
// in the garden, skip things too small on screen to notice
const small = []; let cutX = 1e9, cutZ = 0;
function trim() { const g = room === 'Garden'; if (g ? Math.hypot(pos.x - cutX, pos.z - cutZ) < 1.2 : cutX === 1e9) return; cutX = g ? pos.x : 1e9; cutZ = pos.z; for (const [o, x, z, r, k] of small) if (o.material.name !== 'mirror') o.visible = !g || r > k * Math.hypot(x - pos.x, z - pos.z); }
let glow; function addGlows() { // soft halo around bare lamps
  const P = [], K = []; for (const q of T.glows) { P.push(q[0], q[1], q[2]); K.push(q[3], q[3] ? .55 : .5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2));
  glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { i: { value: new THREE.Vector2() }, h: { value: 800 } }, vertexShader: 'attribute vec2 k; uniform vec2 i; uniform float h; varying float a; void main(){ a = k.x > .5 ? i.y : i.x; vec4 p = modelViewMatrix * vec4(position,1.); p.z += .16; gl_Position = projectionMatrix * p; gl_PointSize = min(h * k.y / max(.3, -p.z), 420.); }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float g = exp(-d * d * 7.) * (1. - smoothstep(.7, 1., d)); gl_FragColor = vec4(vec3(1., .62, .26) * g * a * .14, 1.); }' })); glow.frustumCulled = false; glow.renderOrder = 5; scene.add(glow);
}

// Shower panes are baked as the shared glass material. Isolate them by their
// named model object and room so the windows and terrace glass stay clear.
function isShowerGlass(mesh, roomNode, room) {
  if (mesh.material.name !== 'glass' || !['Bath', 'MasterWC'].includes(room)) return false;
  for (let node = mesh; node && node !== roomNode; node = node.parent) {
    if (/^Shower(?:_\d+)*$/.test(node.name)) return true;
  }
  return false;
}

async function load() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), txt = $('#enterText');
  const interiors = loadInteriors(loader);
  const gltf = await new Promise((ok, no) => loader.load('model/apartment-type-u.web.glb?v=' + T.v, ok, e => { const p = Math.min(1, e.loaded / (e.total || 14e6)); ink.setAttribute('width', 1.5 + p * 14.5); txt.textContent = `بنجهّزها ${Math.round(p * 100)}٪`; }, no));
  await lmReady; txt.textContent = 'بنظبط الإضاءة'; await new Promise(r => setTimeout(r, 30));
  const root = gltf.scene.getObjectByName('Apartment_Type_U'), aniso = Math.min(8, ren.capabilities.getMaxAnisotropy()), cache = new Map(), mirrorMeshes = [];
  furnish(root,await interiors,T);
  for (const n of [...root.children]) {
    const k = n.name === 'Building_Exterior' ? 'Out' : n.name.replace('Room_', ''); roomN[k] = n; const box = boxOf(k);
    n.traverse(o => {
      if (!o.isMesh) return; const src = o.material, kind = o.geometry.attributes.uv1 ? 'BAKE_MAP' : 'BAKE_VERT', frosted = isShowerGlass(o, n, k), key = src.name + k + kind + (frosted ? ':frosted' : '');
      if (src.name === 'mirror') mirrorMeshes.push([o, k]);
      let m = cache.get(key);
      if (!m) {
        m = src.clone(); m.name = src.name; for (const t of ['map', 'normalMap', 'roughnessMap']) if (m[t]) m[t].anisotropy = aniso; m.metalnessMap = null; if (m.emissiveMap) m.emissiveMap.anisotropy = aniso; m.vertexColors = false;
        // Satin frost: diffuse highlights and a soft, nearly opaque milky pane.
        if (frosted) { m.color.setHex(0xe9efed); m.roughness = .88; m.metalness = 0; m.opacity = .92; }
        if (src.userData.emissiveStrength) m.emissiveIntensity = src.userData.emissiveStrength; if (m.transparent) { m.depthWrite = false; if (m.name === 'glass') m.side = THREE.FrontSide, m.side = THREE.DoubleSide; }
        if (m.alphaTest > 0) { m.alphaToCoverage = true; m.forceSinglePass = true; } m.userData = { room: k, base: m.emissiveIntensity }; patch(m, kind, box); cache.set(key, m); mats.push(m);
      }
      o.material = m; if (m.transparent) o.renderOrder = m.name === 'glass' ? 2 : 1; o.matrixAutoUpdate = false; o.updateMatrix();
    });
  }
  scene.add(gltf.scene); { scene.updateMatrixWorld(true); const b = new THREE.Box3(); for (const k in roomN) roomN[k].traverse(o => { if (!o.isMesh) return; b.setFromObject(o); const s = b.getBoundingSphere(new THREE.Sphere()); small.push([o, s.center.x, s.center.z, s.radius, OUTDOOR.has(k) ? .0075 : .02]); }); } door = root.getObjectByName('Door_Entrance'); scene.updateMatrixWorld(true);
  pm = new THREE.PMREMGenerator(ren); setMode(mode, true);
  for (const k of Object.keys(roomN)) { probe(k); await new Promise(r => setTimeout(r)); }
  for (const m of mats) { const k = m.userData.room, b = boxOf(k); m.envMap = env[k].texture; if (b) { b.pos.set(...(PROBE[k] || b.pos.toArray())); patch(m, m.defines.BAKE_MAP ? 'BAKE_MAP' : 'BAKE_VERT', b); } m.needsUpdate = true; }
  addGlows(); grass = makeGrass(grassT, { uSun: uSunOut, uLamp: uOut }, T.bmax); grass.material.uniforms.time = uTime; grass.visible = false; scene.add(grass);
  // real mirrors, drawn only while you are in the same room
  for (const [o, k] of mirrorMeshes) {
    const g = o.geometry, w = new THREE.Box3().setFromObject(o), c = w.getCenter(new THREE.Vector3()), s = w.getSize(new THREE.Vector3()), n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0).transformDirection(o.matrixWorld), W = Math.max(s.x, s.z), round = g.attributes.position.count > 20;
    const r = new Reflector(round ? new THREE.CircleGeometry(W / 2, 56) : new THREE.PlaneGeometry(W, s.y), { textureWidth: touch ? 640 : 1024, textureHeight: Math.round((touch ? 640 : 1024) * s.y / W), multisample: 4, color: 0xf4f4f2 }); r.position.copy(c).addScaledVector(n, .001); r.lookAt(c.clone().add(n)); scene.add(r); mirrors.push([r, k]); o.visible = false;
  }
  room = ''; show('Lobby'); resize(); place('Lobby'); await ren.compileAsync(scene, cam).catch(() => { }); film.render(scene, cam);
  G.removeAttribute('clip-path'); ready = true; const b = $('#enter'); b.disabled = false; $('#tourGo').disabled = false; txt.textContent = 'ابدأ الجولة'; window.__tour.ready = true;
  if(window!==top){
    body.dataset.mode=mode;
    for(const button of document.querySelectorAll('#mood [data-m]'))button.setAttribute('aria-pressed',button.dataset.m===mode);
    $('.switch').onclick=e=>{e.preventDefault();parent.postMessage('unit-exit',location.origin)};
    $('#full').onclick=()=>parent.document.fullscreenElement?parent.document.exitFullscreen():parent.document.documentElement.requestFullscreen?.();
    $('#enter').click();
    parent.postMessage('unit-ready',location.origin);
  }
}

// ------------------------------------------------------------------ walking
var ready = false, walking = false, yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, room = '', target = null, dirty = 3, opened = false; dirty = 3; const pos = new THREE.Vector3(13.7, EYE, 9.1), vel = new THREE.Vector2(), keys = new Set(), joy = { x: 0, y: 0 };
const solids = T.colliders, leaf = T.entrance.r;
function show(k) { const s = SEE[k]; for (const n in roomN) roomN[n].visible = !s || s.includes(n); if (roomN.Lobby) roomN.Lobby.visible = k === 'Living' || k === 'Lobby' || k === 'GuestWC'; for (const [m, r] of mirrors) m.visible = r === k; }
const roomAt = (x, z) => ALL.find(k => inR(T.rooms[k].r, x, z)) || room;
function setRoom(k) { if (k === room) return; room = k; show(k); const r = T.rooms[k]; $('#room strong').textContent = r.ar; $('#room span').textContent = k === 'Lobby' ? 'الباب قدامك' : k === 'Garden' ? 'امشي في الممرات زي ما تحب' : size(k) + ' متر'; for (const z in zones) zones[z].classList.toggle('here', z === k); svg.setAttribute('viewBox', walking && k === 'Garden' ? VB.park : VB.home); body.classList.toggle('in-park', k === 'Garden'); }
function place(k) { room = ''; const s = SPOT[k]; pos.set(s[0], EYE, s[1]); tYaw = yaw = Math.atan2(s[0] - s[2], s[1] - s[4]); tPitch = pitch = Math.atan2(s[3] - EYE, Math.hypot(s[2] - s[0], s[4] - s[1])); target = null; vel.set(0, 0); setRoom(k); film.ssr.histOn.value = 0; dirty = 3; expK = eye(); ren.toneMappingExposure = expB * expK; sync(); }
function sync() { cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0); you.setAttribute('transform', `translate(${pos.x.toFixed(3)} ${pos.z.toFixed(3)}) rotate(${(-yaw * 57.2958 - 90).toFixed(1)}) scale(${walking && room === 'Garden' ? 3.4 : 1})`); dirty = Math.max(dirty, 2); }
function blocked(x, z) { if (!opened && inR(leaf, x, z, R)) return true; for (const c of solids) { const dx = x - Math.max(c[0], Math.min(c[2], x)), dz = z - Math.max(c[1], Math.min(c[3], z)); if (dx * dx + dz * dz < R * R) return true; } const o = { Lobby: 1 }; return !ALL.some(k => inR(T.rooms[k].r, x, z, .14)); }
function step(dx, dz) { const n = Math.ceil(Math.hypot(dx, dz) / .06) || 1; let moved = false; for (let i = 0; i < n; i++) { const x = pos.x + dx / n, z = pos.z + dz / n; if (!blocked(x, z)) { pos.x = x; pos.z = z; moved = true; } else if (!blocked(x, pos.z) && Math.abs(dx) > 1e-5) { pos.x = x; moved = true; } else if (!blocked(pos.x, z) && Math.abs(dz) > 1e-5) { pos.z = z; moved = true; } } return moved; }
const fade = f => { $('#fade').classList.add('on'); setTimeout(() => { f(); sync(); requestAnimationFrame(() => $('#fade').classList.remove('on')); }, 290); };
let howT; const hint = (t, ms = 7000) => { const h = $('#how'); h.textContent = t; h.classList.add('on'); clearTimeout(howT); howT = setTimeout(() => h.classList.remove('on'), ms); };
function walk() { if (walking) return; walking = true; body.classList.replace('is-plan', 'is-walk'); scrollTo(0, 0); room = ''; setRoom(roomAt(pos.x, pos.z)); canvas.focus({ preventScroll: true }); hint(touch ? 'اسحب عشان تبص حواليك. الدايرة تمشّيك، أو دوس على الأرض.' : 'اسحب بالماوس عشان تبص. امشي بالأسهم أو WASD، أو دوس على الأرض.'); }
function sheet() { walking = false; keys.clear(); target = null; ui.close(); ui.shut(); body.classList.replace('is-walk', 'is-plan'); svg.setAttribute('viewBox', VB.home); $('#enter').textContent = 'ارجع مكانك'; first = false; }
// a prepared viewpoint, and turning towards a point without moving
const view = s => { opened = true; doorT = 1; first = false; const f = () => { const k = roomAt(s[0], s[1]), old = SPOT[k]; SPOT[k] = s; place(k); SPOT[k] = old; }; if (walking) fade(f); else { f(); walk(); } };
const face = (x, y, z) => { const a = Math.atan2(pos.x - x, pos.z - z); target = null; tYaw = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); tPitch = Math.atan2(y - EYE, Math.hypot(x - pos.x, z - pos.z)); };
const ui = makeUI({ T, cam, pos, view, face });
function go(k) { if (!ready) return; ui.close(); if (k !== 'Lobby') { opened = true; doorT = 1; } if (walking) fade(() => place(k)); else { place(k); walk(); } }
let first = true; $('#enter').onclick = () => { if (first) { first = false; place('Lobby'); walk(); setTimeout(() => { opened = true; target = { x: 13.7, z: 6.6, auto: 1 }; }, 1100); } else walk(); };
$('#tourGo').onclick = () => { if (ready) ui.play(); }; $('#bigPlan').onclick = sheet; for (const b of document.querySelectorAll('#mood [data-m]')) b.onclick = () => { if (ready) { setMode(b.dataset.m); if (!walking) { apply(goal()); fadeMode = null; } } }; $('#lamps').onclick = () => { if (ready) { lampsOn = !lampsOn; setMode(mode); } }; $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
addEventListener('keydown', e => { if (!walking) return; if (e.code === 'Escape') return ui.listOpen() ? ui.shut() : ui.isOpen() ? ui.close() : sheet(); if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { if (e.target.closest?.('#plan, #list')) return; ui.stop(); keys.add(e.code); target = null; first = false; e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null; canvas.addEventListener('pointerdown', e => { ui.stop(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, t: performance.now() }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.d += Math.abs(dx) + Math.abs(dy); const k = touch ? .0052 : .0034; tYaw += dx * k; tPitch = Math.max(-1.3, Math.min(1.3, tPitch + dy * k)); });
const ray = new THREE.Raycaster(); const up = e => { if (drag?.id !== e.pointerId) return; if (drag.d < 7 && performance.now() - drag.t < 450) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const d = ray.ray.direction; if (d.y < -.05) { const t = Math.min(room === 'Garden' ? 16 : 6, EYE / -d.y); target = { x: pos.x + d.x * t, z: pos.z + d.z * t }; } } drag = null; canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); target = null; vel.y += -Math.sign(e.deltaY) * .9; }, { passive: false });
const st = $('#stick'), nub = st.firstElementChild; const sj = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; nub.style.transform = `translate(${x * 36}px,${y * 36}px)`; target = null; };
st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); sj(e); }); st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) sj(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { joy.x = joy.y = 0; nub.style.transform = ''; });

function resize() { const r = dpr = renderScale(); const w = innerWidth, h = innerHeight; ren.setPixelRatio(r); film.size(Math.floor(w * r), Math.floor(h * r)); ren.setSize(w, h, false); if (glow) glow.material.uniforms.h.value = h * r; cam.aspect = w / h; cam.fov = w < h ? 73 : 58; cam.updateProjectionMatrix(); dirty = 3; }
addEventListener('resize', resize);
const live = () => { if (grass) { grass.visible = room === 'Garden' || room === 'Terrace'; grass.material.uniforms.eye.value.copy(cam.position); } dome.position.copy(cam.position); };
let wet = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; if (!ready || !walking) return;
  let fx = joy.x, fy = -joy.y; const K = c => keys.has(c); if (K('KeyW') || K('ArrowUp')) fy = 1; if (K('KeyS') || K('ArrowDown')) fy = -1; if (K('KeyD')) fx = 1; if (K('KeyA')) fx = -1; if (K('ArrowLeft') || K('KeyQ')) tYaw += 1.7 * dt; if (K('ArrowRight') || K('KeyE')) tYaw -= 1.7 * dt;
  const run = K('ShiftLeft') || K('ShiftRight') ? 1.7 : 1, l = Math.hypot(fx, fy) || 1, e = 1 - Math.exp(-dt * 9); vel.x += (fx / Math.max(1, l) * SPEED * run - vel.x) * e; vel.y += (fy / Math.max(1, l) * SPEED * run - vel.y) * e; let moving = false;
  if (target) { const dx = target.x - pos.x, dz = target.z - pos.z, d = Math.hypot(dx, dz); if (d < .06) target = null; else { const s = Math.min(d, SPEED * (room === 'Garden' ? 1.7 : 1) * dt * Math.min(1, d * 1.6 + .15)); if (!(target.auto && doorT < .55) && !step(dx / d * s, dz / d * s)) target = null; moving = true; } }
  else if (vel.lengthSq() > 1e-4) { const s = Math.sin(yaw), c = Math.cos(yaw); { const g = room === 'Garden' ? 1.7 : 1; step((vel.x * c - vel.y * s) * dt * g, (-vel.x * s - vel.y * c) * dt * g); } moving = true; } else vel.set(0, 0);
  if (fadeMode) { const f = fadeMode; f.t = Math.min(1, f.t + dt / 1.1); const e = f.t * f.t * (3 - 2 * f.t), g = {}; for (const k in f.b) g[k] = k === 'sun' ? f.b.sun.map((v, i) => Math.exp(Math.log(f.a.sun[i] + .001) * (1 - e) + Math.log(v + .001) * e) - .001) : f.a[k] + (f.b[k] - f.a[k]) * e; apply(g); if (f.t === 1) { fadeMode = null; stale = [room, ...(SEE[room] || ALL).filter(k => k !== room), ...Object.keys(roomN)].filter((k, i, a) => roomN[k] && a.indexOf(k) === i); } }
  else if (stale.length && !moving && pm) { probe(stale.shift()); dirty = 2; }
  trim(); { const d = eye() - expK; if (Math.abs(d) > .004) { expK += d * (1 - Math.exp(-dt * 2.2)); ren.toneMappingExposure = expB * expK; dirty = Math.max(dirty, 1); } }
  const q = 1 - Math.exp(-dt * 16); if (Math.abs(tYaw - yaw) + Math.abs(tPitch - pitch) > 1e-4) { yaw += (tYaw - yaw) * q; pitch += (tPitch - pitch) * q; moving = true; }
  if (opened && doorT < 1) { doorT = Math.min(1, doorT + dt / 1.5); moving = true; } if (door && door.userData.t !== doorT) { door.userData.t = doorT; const k = doorT * doorT * (3 - 2 * doorT); door.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * (1 - k * .5)); door.traverse(o => { o.updateMatrixWorld(true); }); }
  if (moving) { setRoom(roomAt(pos.x, pos.z)); sync(); }
  ui?.frame(room);
  const pool = !moving && (room === 'Garden' || room === 'Terrace') && T.map.pools.some(p => p.some(q => Math.hypot(q[0] - pos.x, q[1] - pos.z) < 7)) && now - wet > 55; if (moving || pool) uTime.value += Math.min(.1, (now - wet) / 1000); if (moving || pool) { wet = now; if (pool) dirty = Math.max(dirty, 1); }
  if (dirty <= 0 && film.ok && film.n < 20 && !stale.length && !fadeMode) { dirty = 0; live(); film.render(scene, cam, true); window.__tour.frames++; } // standing still: keep refining
  else if (dirty > 0) { // draw only when something changed, and soften resolution if the graphics chip struggles
    dirty--; live(); film.render(scene, cam); window.__tour.frames++;
  }
}
window.__tour = { mood: (m, l = true) => { lampsOn = l; mode = m; setMode(m); fadeMode = null; apply(goal()); for (const k of [room, ...(SEE[room] || [])]) if (roomN[k]) probe(k); stale = []; }, ready: false, frames: 0, go: k => { opened = true; doorT = 1; place(k); if (!walking) walk(); }, ui, look: (x, z, tx, ty, tz) => { SPOT._ = [x, z, tx, ty, tz]; opened = true; doorT = 1; const k = roomAt(x, z); SPOT[k + '_'] = 0; const s = SPOT[k]; SPOT[k] = SPOT._; place(k); SPOT[k] = s; if (!walking) walk(); }, step, blocked, pos, ren, scene, cam, state: () => ({ room, dpr, x: pos.x, z: pos.z, calls: ren.info.render.calls, tris: ren.info.render.triangles }), draw: (n = 12) => { trim(); live(); film.render(scene, cam); for (let i = 1; i < n; i++) film.render(scene, cam, true); dirty = 0; }, film, fps: (n = 12) => { const gl = ren.getContext(), b = new Uint8Array(4), f = () => { film.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); }; resize(); trim(); live(); f(); const a = performance.now(); for (let i = 0; i < n; i++) f(); return +((performance.now() - a) / n).toFixed(1); } };
requestAnimationFrame(frame);
load().catch(e => { console.error(e); window.stuck('الشقة ما اتحمّلتش. لو فاتح الملف مباشرة، شغّله من ملف "شغّل الجولة".'); });
