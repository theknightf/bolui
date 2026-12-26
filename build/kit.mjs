// Modelling helpers: rounded boxes, cushions, lofts, cloth sheets, foliage. Units: metres.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'node:fs';
export { THREE };

// after every object the sequence returns to its recorded state, so editing one object never moves another
const SEEDS = fs.existsSync('seeds.json') && !process.env.RESEED ? JSON.parse(fs.readFileSync('seeds.json')) : null, seen = {}; const isolate = (o) => { const k = o.room + '/' + o.name, n = seen[k] = (seen[k] || 0) + 1, id = k + (n > 1 ? '#' + n : ''); if (SEEDS) { if (id in SEEDS) seed = SEEDS[id]; } else (globalThis.SEEDLOG ||= {})[id] = seed; };
let seed = 7; export const rnd = (a = 0, b = 1) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

export const mats = {};
export const M = (n, o) => mats[n] = { name: n, color: lin(o.c ?? 0xffffff), rough: o.r ?? .6, metal: o.m ?? 0, tex: o.t, nk: o.nk ?? 1, two: !!o.two, noCast: !!o.noCast, emissive: o.e ? lin(o.e).map(v => v * (o.ek ?? 1)) : null, opacity: o.o ?? 1, wood: !!o.wood, et: !!o.et, vary: !!o.vary };
M('paint', { t: 'paint', c: 0xefe9df, r: 1 }); M('ceiling', { t: 'paint', c: 0xf6f3ed, r: 1 }); M('trim', { c: 0xefeae1, r: .42 });
M('paintSage', { t: 'paint', c: 0xc6c6b4, r: 1 }); M('paintSand', { t: 'paint', c: 0xdccdb8, r: 1 }); M('facade', { t: 'stucco', c: 0xe4ddd0, r: 1 });
M('stoneFloor', { t: 'stoneFloor' }); M('oakFloor', { t: 'oakFloor' }); M('bathFloor', { t: 'bathFloor' }); M('travWall', { t: 'travWall' }); M('tileWall', { t: 'tileWall' });
M('paving', { t: 'paving' }); M('grass', { t: 'grass' }); M('oak', { t: 'oak', wood: 1 }); M('walnut', { t: 'walnut', wood: 1 }); M('marble', { t: 'marble' });
M('boucle', { t: 'boucle' }); M('boucleSand', { t: 'boucle', c: 0xd9c3a5 }); M('linenWhite', { t: 'linen', c: 0xf7f3ec }); M('linenSand', { t: 'linen', c: 0xcfb998 }); M('linenTaupe', { t: 'linen', c: 0x8d7a66 });
M('bedWhite', { t: 'bedlinen', c: 0xf7f3ec }); M('bedSand', { t: 'bedlinen', c: 0xd8c4a4 }); M('throwTaupe', { t: 'terry', c: 0x8a735c, nk: 1.6 }); M('throwSage', { t: 'terry', c: 0x87906f, nk: 1.6 });
M('pavers', { t: 'pavers', nk: 1.3 }); M('kerb', { t: 'kerb' }); M('coping', { t: 'kerb', c: 0xfff2dc }); M('poolTile', { c: 0x5c9ea3, r: .25 });
M('linenSage', { t: 'linen', c: 0x8d947b }); M('linenRust', { t: 'linen', c: 0xa9663f }); M('linenChar', { t: 'linen', c: 0x4b4540 }); M('drape', { t: 'linen', c: 0xdccfbb, two: 1 }); M('towel', { t: 'terry', c: 0xfffaf0 });
M('sheer', { t: 'linen', c: 0xffffff, two: 1, noCast: 1, o: .38 }); M('rug', { t: 'rug' }); M('leather', { t: 'leather' });
M('leaf', { t: 'leaf', two: 1 }); M('foliage', { c: 0x5c7340, r: .7, two: 1 }); M('foliageDark', { c: 0x3c5630, r: .7, two: 1 }); M('foliageLight', { c: 0x87985a, r: .7, two: 1 }); M('bloom', { c: 0xc93f78, r: .7, two: 1 }); M('soil', { c: 0x33261c, r: 1 }); M('bark', { t: 'barkT', c: 0xffffff, r: 1 });
M('black', { c: 0x1b1a19, r: .5 }); M('blackMetal', { c: 0x1d1c1b, r: .38, m: .6 }); M('bronze', { c: 0x35302c, r: .42, m: .5 }); M('brass', { c: 0xd0b78c, r: .28, m: 1 }); M('steel', { c: 0xc4c3c0, r: .24, m: 1 }); M('chrome', { c: 0xe6e6e6, r: .08, m: 1 });
M('ceramic', { c: 0xf4f2ee, r: .1 }); M('ceramicMatte', { c: 0xe4dacb, r: .75 }); M('clay', { c: 0xa87450, r: .85 }); M('stoneware', { c: 0x4c443d, r: .6 }); M('lacquer', { c: 0xe2d8c8, r: .34 }); M('lacquerDark', { c: 0x4a413a, r: .36 });
M('glassBlack', { c: 0x0b0b0c, r: .05 }); M('screen', { c: 0x070708, r: .1 }); M('plasticWhite', { c: 0xefeeec, r: .35 });
M('glass', { c: 0xf2f7f5, r: .02, noCast: 1, o: .10, two: 1 }); M('mirror', { c: 0xf2f2f2, r: .02, m: 1 });
M('shade', { c: 0xfff0d6, r: .9, noCast: 1, e: 0xffbe72, ek: .45, two: 1 }); M('opal', { c: 0xfff6e6, r: .3, noCast: 1, e: 0xffcf8c, ek: 2.2 }); M('led', { c: 0xffffff, r: .5, noCast: 1, e: 0xffc97c, ek: 4 }); M('spot', { c: 0xffffff, noCast: 1, e: 0xffdca6, ek: 6 });
M('paper', { c: 0xeee7da, r: .9 }); M('bookA', { c: 0x8a5a3c, r: .8 }); M('bookB', { c: 0xd8cbb6, r: .8 }); M('bookC', { c: 0x3f4a44, r: .8 }); M('bookD', { c: 0x25262a, r: .7 });
M('fruit', { c: 0xb5c04a, r: .4 }); M('orange', { c: 0xd98324, r: .5 }); M('hedge', { t: 'grass', c: 0x9aa58a, r: 1 }); M('panelBrown', { t: 'stucco', c: 0x54402f, r: 1 }); M('winLit', { t: 'win', c: 0x6b6b6b, r: .08, e: 0xffffff, ek: 1.5, et: 1 }); M('winDark', { c: 0x1b2024, r: .06 }); M('water', { c: 0x6fb3bb, r: .03, e: 0x4fd6e2, ek: .9 }); M('curb', { t: 'stucco', c: 0xe9e0d2, r: 1 }); M('ledOut', { c: 0xfff0d8, r: .5, noCast: 1, e: 0xffc164, ek: 5 }); M('poolLed', { c: 0xe8ffff, r: .5, noCast: 1, e: 0x58dcff, ek: 2.6 }); M('bloomWhite', { c: 0xeee6e4, r: .7, two: 1 }); M('canvasTop', { t: 'linen', c: 0xc99a66, two: 1 }); M('concrete', { t: 'stucco', c: 0xb8ada0, r: 1 }); M('palmBark', { t: 'palmBark' });
for (const a of ['art1', 'art2', 'art3', 'art4']) M(a, { t: a, r: .85 });
{ const seen = new Set(); for (const e of Object.values(JSON.parse(fs.readFileSync('out/tex/ph_index.json')))) if (typeof e === 'string' && !seen.has(e)) { seen.add(e); M(e, { t: e, two: fs.existsSync(`out/tex/${e}_c.png`) ? 1 : 0 }); } }
// green the scanned leaves towards the garden palette
for (const [n, c] of [['ph_shrub_04', [.55, .78, .42]], ['ph_periwinkle_plant', [.85, .82, 1.05]], ['ph_jacaranda_tree_leaves', [.80, .92, .62]], ['ph_anthurium_botany_01', [1.3, 1.5, 1.2]], ['ph_calathea_orbifolia_01', [1.2, 1.35, 1.1]], ['ph_pachira_aquatica_01_leaves', [1.25, 1.35, 1.1]]]) mats[n].color = c;
for (const m of Object.values(mats)) {
  m.size = [1, 1]; m.avg = [...m.color];
  if (m.tex) { const j = JSON.parse(fs.readFileSync(new URL(`./out/tex/${m.tex}.json`, import.meta.url))); m.size = j.m; m.maps = j.maps; m.own = j.own; m.cut = j.cut; m.isl = j.isl; m.avg = m.avg.map((v, i) => v * j.avg[i]); }
}

const from = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
const axis = (L, r, seg) => {
  const h = L / 2; r = Math.min(r, h * .999); const a = r > .012 ? [-h, -h + r * .586, -h + r] : [-h, -h + r];
  const inner = L - 2 * r, n = Math.max(1, Math.ceil(inner / seg)), mid = []; for (let i = 1; i < n; i++) mid.push(-h + r + inner * i / n);
  return [...a, ...mid, ...a.map(v => -v).reverse()];
};
// rounded box centred at the origin. crown() may displace points before normals are rebuilt
export function rbox(w, h, d, r = .004, seg = .2, crown) {
  r = Math.min(r, w / 2 * .98, h / 2 * .98, d / 2 * .98);
  const X = axis(w, r, seg), Y = axis(h, r, seg), Z = axis(d, r, seg), pos = [], nor = [], idx = [], H = [w / 2 - r, h / 2 - r, d / 2 - r];
  const face = (U, V, f, flip) => { const b = pos.length / 3; for (const v of V) for (const u of U) { const p = f(u, v), q = p.map((c, k) => Math.max(-H[k], Math.min(H[k], c))), n = p.map((c, k) => c - q[k]), l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) { pos.push(q[k] + n[k] / l * r); nor.push(n[k] / l); } }
    const W = U.length; for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = b + j * W + i, c = a + W; flip ? idx.push(a, c, a + 1, a + 1, c, c + 1) : idx.push(a, a + 1, c, a + 1, c + 1, c); } };
  face(X, Y, (x, y) => [x, y, d / 2]); face(X, Y, (x, y) => [x, y, -d / 2], 1);
  face(Z, Y, (z, y) => [w / 2, y, z], 1); face(Z, Y, (z, y) => [-w / 2, y, z]);
  face(X, Z, (x, z) => [x, h / 2, z], 1); face(X, Z, (x, z) => [x, -h / 2, z]);
  let g = from(pos, idx);
  if (crown) { g = mergeVertices(g, 1e-5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...crown(p.getX(i), p.getY(i), p.getZ(i), p.getX(i) / w * 2, p.getY(i) / h * 2, p.getZ(i) / d * 2)); g.computeVertexNormals(); }
  else g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
const wob = (x, y, z, f = 9) => Math.sin(x * f + 1.3 * Math.sin(z * f * .7 + y * 3)) * Math.cos(z * f * .8 + 1.7 * Math.sin(x * f * .45));
export const cushion = (w, h, d, { r = .05, crown = .035, wr = .004, seg = .07 } = {}) => rbox(w, h, d, r, seg, (x, y, z, u, v, t) => { const k = (1 - u * u) * (1 - t * t); return [x * (1 + .012 * (1 - t * t)), y + (y > 0 ? crown : -crown * .2) * k + wr * wob(x, y, z), z * (1 + .012 * (1 - u * u))]; });
// scatter pillow lying in the XY plane, thickness along z
export function pillow(w, h, t) {
  const n = 14, pos = [], idx = [], ph = rnd(0, 9);
  for (const s of [1, -1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n * 2 - 1, v = j / n * 2 - 1, e = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), .55);
    const px = .5 * w * u * (1 - .07 * (1 - v * v) * u * u), py = .5 * h * v * (1 - .07 * (1 - u * u) * v * v);
    pos.push(px, py, s * (.5 * t * e + .004 * e * wob(px + ph, 0, py, 16)));
  }
  const W = n + 1; for (let s = 0; s < 2; s++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = s * W * W + j * W + i, c = a + W; s ? idx.push(a, c, a + 1, a + 1, c, c + 1) : idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = mergeVertices(from(pos, idx), 1e-5); g.computeVertexNormals(); return g;
}
export const cyl = (r0, r1, h, s = 24, hs = 1, open = false) => new THREE.CylinderGeometry(r1, r0, h, s, hs, open); // r0 bottom, r1 top
export const sph = (r, s = 20) => new THREE.SphereGeometry(r, s, Math.round(s * .7));
export const lathe = (pts, s = 32) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s); return g; };
export const latheS = (pts, s = 32, n = 26) => lathe(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [Math.max(0, p.x), p.y]), s);
export const tube = (pts, r, s = 8, n = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .4), n, r, s, false);
export const torus = (R, r, s = 40) => new THREE.TorusGeometry(R, r, 8, s);
// loft through superellipse rings [y, width, depth, zOffset, exponent]
export function loft(rings, s = 36, cap0 = true, cap1 = true) {
  const pos = [], idx = [];
  for (const [y, w, d, z = 0, e = 2.4] of rings) for (let i = 0; i < s; i++) { const a = i / s * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** (2 / e) * w / 2, y, z + Math.sign(q) * Math.abs(q) ** (2 / e) * d / 2); }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s, c = a + s, d = b + s; idx.push(a, c, b, b, c, d); }
  for (const [on, j, f] of [[cap0, 0, 0], [cap1, rings.length - 1, 1]]) if (on) { const c = pos.length / 3, R = rings[j]; pos.push(0, R[0], R[3] || 0); for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s; f ? idx.push(c, b, a) : idx.push(c, a, b); } }
  const g = from(pos, idx); g.computeVertexNormals(); return g;
}
export function sheet(nu, nv, f, su, sv) { // cloth: own uv in metres
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu * su, j / nv * sv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = from(pos, idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData.uvm = true; g.computeVertexNormals(); return g;
}
export const curtain = (w, h, folds, amp = .045) => { const p = rnd(0, 6); return sheet(folds * 8, 7, (u, v) => { const a = u * folds * 6.283 + p; return [(u - .5) * w + .012 * Math.sin(a * 2) * (1 - v * .3), v * h, amp * (Math.sin(a) + .25 * Math.sin(a * .5 + 1)) * (1 - .25 * v) + .012 * Math.sin(u * 9 + v * 4)]; }, w * 2, h); };
// foliage: leaves as bent strips. L = {base, dir, len, wid, bend}
const V = (...a) => new THREE.Vector3(...a);
export function leaves(list, seg = 4) {
  const pos = [], uv = [], idx = [];
  for (const l of list) {
    const d = V(...l.dir).normalize(), up = V(0, 1, 0); let side = V().crossVectors(d, up); if (side.lengthSq() < 1e-4) side = V(1, 0, 0); side.normalize().applyAxisAngle(d, l.roll ?? rnd(-.5, .5));
    const nn = V().crossVectors(side, d).normalize(), b = pos.length / 3; const P = V(...l.base), dd = d.clone();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, w = l.wid * .5 * (l.blade ? Math.min(1, t * 6 + .5) * Math.pow(1 - t, .45) : Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * .97 + .02), .72)), .8)), cup = w * (l.cup ?? .28);
      if (seg < 3 && !l.wide) { if (i === 0 || i === seg) { pos.push(P.x, P.y, P.z); uv.push(.5, t); } else { pos.push(P.x + side.x * w, P.y + side.y * w, P.z + side.z * w, P.x - side.x * w, P.y - side.y * w, P.z - side.z * w); uv.push(0, t, 1, t); } }
      else { for (const s of [-1, 0, 1]) { pos.push(P.x + side.x * w * s + nn.x * cup * s * s, P.y + side.y * w * s + nn.y * cup * s * s, P.z + side.z * w * s + nn.z * cup * s * s); uv.push(.5 + s * .5, t); } }
      dd.addScaledVector(V(0, -1, 0), (l.bend ?? .5) / seg * (.4 + t)).normalize(); P.addScaledVector(dd, l.len / seg);
    }
    if (seg < 3 && !l.wide) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) { const a = b + i * 3 + k, c = a + 3; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const g = from(pos, idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData.uvm = true; g.computeVertexNormals(); return g;
}

export const objects = [], lights = [], colliders = [];
const E = new THREE.Euler(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1);
export class Obj {
  constructor(room, name) { this.room = room; this.name = name; this.parts = []; this.cols = []; this.lights = []; objects.push(this); }
  add(m, g, x = 0, y = 0, z = 0, o = {}) {
    if (!mats[m]) throw Error('material ' + m); if (g.index === null) g = mergeVertices(g); g = g.clone(); mapUV(g, mats[m], o);
    E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), Q.setFromEuler(E), S1)); this.parts.push([m, g]); return this;
  }
  // box: x,z = centre, y = bottom
  box(m, w, h, d, x, y, z, o = {}) { return this.add(m, rbox(w, h, d, o.r ?? .003, o.seg ?? .2), x, y + h / 2, z, { long: w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z', ...o }); }
  col(x0, z0, x1, z1) { this.cols.push([x0, z0, x1, z1]); return this; }
  light(l) { this.lights.push(l); return this; }
  place(x, z, rot = 0, y = 0) {
    const m = new THREE.Matrix4().compose(V(x, y, z), Q.setFromEuler(E.set(0, rot, 0)), S1);
    for (const p of this.parts) p[1].applyMatrix4(m);
    for (const l of this.lights) { for (const k of ['p', 'a', 'b']) if (l[k]) l[k] = V(...l[k]).applyMatrix4(m).toArray(); if (l.d) l.d = V(...l.d).transformDirection(m).toArray(); lights.push({ room: this.room, ...l }); }
    for (const c of this.cols) { const P = [[0, 1], [2, 1], [0, 3], [2, 3]].map(([a, b]) => V(c[a], 0, c[b]).applyMatrix4(m)); colliders.push([Math.min(...P.map(p => p.x)), Math.min(...P.map(p => p.z)), Math.max(...P.map(p => p.x)), Math.max(...P.map(p => p.z))].map(v => +v.toFixed(3))); }
    isolate(this); return this;
  }
}
// box-projected uv in metres; splits vertices where the projection axis changes; wood grain (texture v) follows the long side
function mapUV(g, m, o) {
  if (g.userData.own) return; const s = m.size, ox = rnd(), oy = rnd();
  if (o.fit) { const tl = o.tile; g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) { let a = (p.getX(i) - b.min.x) / (b.max.x - b.min.x), c = 1 - (p.getY(i) - b.min.y) / (b.max.y - b.min.y); if (tl !== undefined) { a = (.01 + a * .98 + (tl & 1)) / 2; c = (.01 + c * .98 + (tl >> 1)) / 2; } uv.push(a, c); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return; }
  if (g.userData.uvm) { const uv = g.attributes.uv; if (m.name !== 'leaf') for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / s[0], uv.getY(i) / s[1]); return; }
  if (!m.tex) { g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return; }
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, map = new Map(), pos = [], nor = [], uv = [], idx = [], long = o.long || 'y';
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], A = V().fromBufferAttribute(P, a), n = V().fromBufferAttribute(P, b).sub(A).cross(V().fromBufferAttribute(P, c).sub(A)); const q = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)], ax = q[1] >= q[0] && q[1] >= q[2] ? 1 : q[0] > q[2] ? 0 : 2;
    for (const i of [a, b, c]) { const k = i * 3 + ax; let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); const p = [P.getX(i), P.getY(i), P.getZ(i)]; pos.push(...p); nor.push(N.getX(i), N.getY(i), N.getZ(i));
      let U, W; const [x, y, z] = p; if (ax === 0) [U, W] = long === 'z' ? [y, z] : [z, y]; else if (ax === 1) [U, W] = long === 'x' ? [z, x] : [x, z]; else[U, W] = long === 'x' ? [y, x] : [x, y];
      uv.push(U / s[0] + ox, W / s[1] + oy); } idx.push(j); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
}
export function finalize(o) { // -> [{mat, position, normal, uv, index}]
  const by = new Map(); for (const [m, g] of o.parts) { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (by.get(m) || by.set(m, []).get(m)).push(g); }
  return [...by].map(([m, gs]) => { const g = gs.length > 1 ? mergeGeometries(gs.map(q => { q.userData = {}; if (q.index.array instanceof Uint16Array) q.setIndex([...q.index.array]); return q; })) : gs[0]; return { mat: m, position: new Float32Array(g.attributes.position.array), normal: new Float32Array(g.attributes.normal.array), uv: new Float32Array(g.attributes.uv.array), index: new Uint32Array(g.index.array) }; });
}
