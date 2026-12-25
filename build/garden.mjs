// The compound outside, following the project render: curved paths with lit edges, lagoons, palms,
// up-lit trees, bougainvillea, timber benches, and white and brown apartment blocks.
import { THREE, Obj, rnd, cyl, sph, lathe, tube, leaves, rbox, colliders } from './kit.mjs';
import { H, openings } from './plan.mjs';
import { model, put, cards, ISL, jacaranda } from './ph.mjs';
const PI = Math.PI, W = PI / 2, S = PI, R = 'Garden', O = n => new Obj(R, n), Y = -.06;
const gold = k => [k, .70 * k, .34 * k];
export const map = { paths: [], pools: [], blocks: [], bounds: [-22, -45, 32, 1.5] };
const v2 = a => a.map(p => new THREE.Vector3(p[0], 0, p[1]));
const spline = (pts, closed, step = .45) => { const c = new THREE.CatmullRomCurve3(v2(pts), closed, 'catmullrom', .5), n = Math.ceil(c.getLength() / step), P = c.getSpacedPoints(n).map(p => [p.x, p.z]); return P; };
const plain = (o, m, w, h, d, x, y, z, s = 3) => o.add(m, new THREE.BoxGeometry(w, h, d, Math.ceil(w / s), Math.ceil(h / s), Math.ceil(d / s)), x, y + h / 2, z, { long: w > h ? 'x' : 'y' });

// ribbon that follows a line, offset sideways; a and b are the two side offsets
function ribbon(P, closed, a, b, y, cols = 1) {
  const pos = [], uv = [], idx = [], n = P.length; let L = 0;
  for (let i = 0; i < n; i++) { const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], s = closed && (i === 0 || i === n - 1) ? [P[1][0] - P[n - 2][0], P[1][1] - P[n - 2][1]] : [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...s) || 1, nx = -s[1] / l, nz = s[0] / l; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); for (let k = 0; k <= cols; k++) { const t = a + (b - a) * k / cols; pos.push(P[i][0] + nx * t, y, P[i][1] + nz * t); uv.push(P[i][0] + nx * t, P[i][1] + nz * t); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < cols; k++) { const q = i * (cols + 1) + k, r = q + cols + 1; idx.push(q, q + 1, r, q + 1, r + 1, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.uvm = true;
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const PATHS = [
  { n: 'Path_Loop', p: [[6, -10.5], [-4, -11.5], [-12, -17], [-14, -26], [-8, -34], [3, -37], [14, -35.5], [22, -30], [25, -21], [19, -13]], w: 2.7, c: true },
  { n: 'Path_Gate', p: [[6, -4.6], [6, -7], [6.1, -9.4]], w: 2.0 },
  { n: 'Path_Home', p: [[1.68, 1.5], [1.7, -1], [2.6, -3.4], [4.6, -4.7], [6, -4.75], [8, -4.6], [14, -4.4], [22, -4.7]], w: 1.35 },
  { n: 'Path_Plaza_West', p: [[-12.6, -22], [-8.5, -21], [-5, -22.4], [-1.5, -22]], w: 2.0 },
  { n: 'Path_Plaza_North', p: [[2.2, -26.5], [3.8, -30], [2.8, -33], [3, -35.8]], w: 2.0 },
  { n: 'Path_Plaza_South', p: [[2.6, -18.5], [4.6, -15.6], [4.2, -13], [5.4, -11.6]], w: 2.0 },
];
const ring = (cx, cz, r, f) => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * 2 * PI, q = f(a); return [cx + Math.cos(a) * r * q * 1.25, cz + Math.sin(a) * r * q]; });
const POOLS = [ring(13.2, -23.2, 4.6, a => .78 + .26 * Math.cos(2 * a + .6) + .12 * Math.sin(3 * a)), ring(-4.2, -28.4, 2.9, a => .85 + .2 * Math.cos(2 * a - .8) + .1 * Math.sin(3 * a + 1)), ring(-5.2, -16.2, 2.1, a => .9 + .16 * Math.cos(2 * a + 2))];
const plaza = ring(1.8, -22.4, 4.3, a => .92 + .07 * Math.cos(3 * a));
const lines = PATHS.map(q => ({ ...q, P: spline(q.p, q.c) }));
const near = (x, z, m) => lines.some(l => l.P.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < (l.w / 2 + m) ** 2)) || inside(plaza, x, z) || POOLS.some(P => inside(P, x, z) || P.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < m * m));

export const inPlaza = (x, z) => inside(plaza, x, z);
export const clash = (x, z, m) => POOLS.some(P => inside(P, x, z)) || lines.some(l => l.P.some(p => Math.hypot(p[0] - x, p[1] - z) < l.w / 2 + m));
export function buildGarden() {
  // ---- ground
  { const o = O('Lawn'), pl = (w, d, x, z, sx, sz) => { const g = new THREE.PlaneGeometry(w, d, sx, sz); o.add('grass', g, x, Y, z, { rx: -W }); }; pl(54, 45, 5, -22.5, 118, 98); pl(20, 9, -10, 4.5, 24, 12); pl(18, 9, 23.57, 4.5, 20, 10); pl(2.02, 1.66, 1.01, .83, 6, 6); o.place(0, 0);
    const f = O('Ground_Far'); f.add('grass', new THREE.PlaneGeometry(130, 60, 26, 12), 5, -.12, -74, { rx: -W }).add('grass', new THREE.PlaneGeometry(38, 60, 10, 14), -41, -.12, -20, { rx: -W }).add('grass', new THREE.PlaneGeometry(38, 60, 10, 14), 51, -.12, -20, { rx: -W }).place(0, 0);
    const s = O('Service_Court'); s.add('paving', new THREE.PlaneGeometry(26, 8, 24, 10), 7, Y, 12.8, { rx: -W }).add('concrete', new THREE.PlaneGeometry(26, 3.4, 24, 6), 7, -.065, 9.2, { rx: -W }); plain(s, 'facade', 26, 2, .2, 7, 0, 13.2, .7); s.place(0, 0); }
  // ---- paths with a stone curb and a warm light line on both sides
  lines.forEach((l, li) => {
    const y = Y + .022 + li * .003, o = O(l.n), h = l.w / 2; map.paths.push({ p: l.P.filter((_, i) => i % 3 === 0 || i === l.P.length - 1).map(p => p.map(v => +v.toFixed(2))), w: l.w });
    o.add('paving', ribbon(l.P, l.c, -h, h, y, 5));
    for (const s of [-1, 1]) { const keep = []; let run = []; for (const p of l.P) { const i = l.P.indexOf(p), a = l.P[Math.max(0, i - 1)], b = l.P[Math.min(l.P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = p[0] - (b[1] - a[1]) / L * h * s, z = p[1] + (b[0] - a[0]) / L * h * s; const cut = inside(plaza, x, z) || lines.some((q, k) => k !== li && q.P.some(r => (r[0] - x) ** 2 + (r[1] - z) ** 2 < (q.w / 2 - .02) ** 2)); if (cut) { if (run.length > 2) keep.push(run); run = []; } else run.push([x, z]); } if (run.length > 2) keep.push(run);
      for (const q of keep) { o.add('curb', ribbon(q, false, -.07, .07, y + .035)).add('ledOut', ribbon(q, false, -.016, .016, y + .041)); for (let i = 0; i < q.length - 1; i += 6) { const e = q[Math.min(q.length - 1, i + 6)]; o.light({ a: [q[i][0], .03, q[i][1]], b: [e[0], .03, e[1]], I: gold(.5), out: 1 }); } } }
    o.place(0, 0);
  });
  { const o = O('Plaza'), sh = new THREE.Shape(plaza.map(p => new THREE.Vector2(p[0], -p[1]))), g = grid(plaza, .42); o.add('paving', g, 0, Y + .045, 0); const c = [...plaza, plaza[0]]; o.add('curb', ribbon(c, true, -.09, .09, Y + .06)); o.place(0, 0); map.plaza = plaza.map(p => p.map(v => +v.toFixed(2))); }
  // ---- lagoons
  POOLS.forEach((P, i) => { const o = O('Lagoon_' + (i + 1)), c = [...P, P[0]]; o.add('water', grid(P, .5), 0, Y + .03, 0).add('curb', ribbon(c, true, -.04, .34, Y + .075, 2)).add('curb', wallRing(c, Y + .01, Y + .075)).add('poolLed', ribbon(c, true, -.075, -.04, Y + .055)); for (let k = 0; k < c.length - 1; k += 4) { const e = c[Math.min(c.length - 1, k + 4)]; o.light({ a: [c[k][0], .08, c[k][1]], b: [e[0], .08, e[1]], I: [.10, .42, .5], out: 1 }); } o.place(0, 0); map.pools.push(P.map(p => p.map(v => +v.toFixed(2))));
    const zs = P.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs); for (let z = z0; z < z1; z += .35) { let a = 99, b = -99; for (let x = -14; x < 24; x += .1) if (inside(P, x, z + .17)) { a = Math.min(a, x); b = Math.max(b, x); } if (b > a) colliders.push([a, z, b, Math.min(z1, z + .35)].map(v => +v.toFixed(2))); } });
  // ---- planting
  const tr = [[9.2, -2.6, 4.4], [13.6, -8.9, 5], [-1.6, -8.4, 5], [9.4, -14.6, 5.2], [-8.4, -17.9, 5], [-9.6, -26.2, 5.4], [7.4, -30.6, 5.6], [18.6, -29, 5.4], [19.6, -18, 5.2], [-1.5, -33.2, 5], [28.6, -27, 6], [28.4, -14, 6], [-17.6, -21, 6], [-16, -33, 6], [9, -40.5, 6.5], [-4, -41, 6.5], [21, -38.6, 6.5]];
  tr.forEach(([x, z, h], i) => tree('Tree_' + (i + 1), x, z, h, h * .36, i < 6 ? 2100 : 1300, i < 6 ? .78 : 1));
  [[-3.2, -5.2, 6.4], [17.4, -9.2, 7.2], [-6.2, -20.4, 6.8], [8.2, -20.2, 6.6], [23, -8.6, 7.4], [-14.6, -11.6, 7], [16.2, -39, 7.6], [-10.6, -38.6, 7.4], [6.6, -26.8, 6.4]].forEach((p, i) => palm('Palm_' + (i + 1), ...p));
  const g = ['foliage', 'foliageLight'], b = ['foliageDark', 'bloom'], w = ['foliageDark', 'bloomWhite']; let k = 0;
  const sh = [[10.6, -.7, .38, .55, g], [6.8, -.65, .42, .55, b], [3.3, -.6, .36, .5, g], [-.6, 1.0, .42, .65, b], [12.6, -.55, .3, .4, w], [3.6, -6.6, .5, .75, b], [8.6, -6.6, .5, .75, b], [10, -6.5, .45, .6, g], [12, -6.6, .5, .7, w], [15, -6.6, .5, .8, b], [18, -6.5, .5, .7, g], [2, -6.6, .45, .6, g], [0, -6.5, .5, .7, w], [-4.6, -6.6, .55, .8, b], [-8, -6.5, .5, .7, g]];
  for (let i = 0; i < 400 && sh.length < 62; i++) { const x = rnd(-19, 29), z = rnd(-42, -9); if (!near(x, z, 1.0) && near(x, z, 2.1) && !sh.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.15)) sh.push([x, z, rnd(.4, .68), rnd(.5, .95), [b, g, w, b][i % 4]]); }
  sh.forEach(a => shrub('Shrub_' + ++k, ...a)); hedge('Hedge_Garden_West', -21, 4.7, -7.55, 1.05, .6); hedge('Hedge_Garden_East', 7.3, 31, -7.55, 1.05, .6); hedge('Hedge_West', -21, -.35, 2.0, 1.5, .7, S); hedge('Hedge_East', 14.9, 31, 2.0, 1.5, .7, S); hedge('Hedge_South', 2, 11, 12.2, 1.15, .6, S);
  tree('Tree_South_1', 7, 14.6, 5, 1.8, 700, 1.5); tree('Tree_South_2', 10.2, 15.2, 5.4, 1.9, 700, 1.5); tree('Tree_South_3', 4.4, 14.9, 5, 1.7, 700, 1.5);
  { const o = O('Timber_Fence'); for (const [x0, z0, x1, z1] of [[-22, -45, 32, -45], [-22, -45, -22, 2], [32, -45, 32, 2]]) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .24), v = x0 === x1; for (let i = 0; i <= n; i++) { const t = i / n; plain(o, 'oak', v ? .03 : .13, .95, v ? .13 : .03, x0 + (x1 - x0) * t, Y, z0 + (z1 - z0) * t); } plain(o, 'oak', v ? .05 : L, .06, v ? L : .05, (x0 + x1) / 2, .72, (z0 + z1) / 2, 4); } o.place(0, 0); }
  // ---- seating and light posts
  [[-.8, -24.4, 2.5], [4.4, -24.2, -2.4], [4.3, -20.4, -.8], [-1, -20.2, .75], [9.6, -27.6, 2.6], [-9.4, -30.6, .9], [17.6, -26.8, -2.2], [-10.4, -19.3, 1.3], [9.8, -11.9 - 1.6, 0], [11.5, -5.9, 0]].forEach((p, i) => bench('Bench_' + (i + 1), ...p));
  parasol('Parasol_1', 1.7, -22.4); parasol('Parasol_2', -8, -30.6);
  let q = 0; for (const l of lines) for (let i = 4; i < l.P.length - 3; i += l.c ? 13 : 11) { const p = l.P[i], e = l.P[i + 1], L = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, s = q % 2 ? 1 : -1, x = p[0] - (e[1] - p[1]) / L * (l.w / 2 + .32) * s, z = p[1] + (e[0] - p[0]) / L * (l.w / 2 + .32) * s; if (inside(plaza, x, z) || lines.some(m => m !== l && m.P.some(r => Math.hypot(r[0] - x, r[1] - z) < m.w / 2))) continue; bollard(++q, x, z); }
  // ---- buildings
  block('Block_North_1', -13, -51, 0, 19, 5, 3); block('Block_North_2', 9.5, -53, 0, 19, 5, 11); block('Block_North_3', 32, -51, 0, 19, 5, 23); block('Block_West', -31, -22, W, 20, 5, 31); block('Block_East', 41.5, -24, -W, 20, 5, 43); block('Block_South_West', -14, 6.5, S, 17, 5, 57); block('Block_South_East', 26.8, 6.5, S, 17, 5, 71); own();
}
// flat polygon filled with a regular grid so baked light has detail inside it
function grid(P, s) {
  const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, n = P.length, rings = Math.ceil(Math.max(x1 - x0, z1 - z0) / 2 / s), pos = [cx, 0, cz], idx = [];
  for (let r = 1; r <= rings; r++) for (const p of P) pos.push(cx + (p[0] - cx) * r / rings, 0, cz + (p[1] - cz) * r / rings);
  for (let i = 0; i < n; i++) idx.push(0, 1 + (i + 1) % n, 1 + i); for (let r = 0; r < rings - 1; r++) for (let i = 0; i < n; i++) { const a = 1 + r * n + i, b = 1 + r * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i], pos[i + 2]); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData.uvm = true; return g;
}
function wallRing(P, y0, y1) { const pos = [], idx = []; P.forEach((p, i) => { pos.push(p[0], y0, p[1], p[0], y1, p[1]); if (i) { const a = i * 2; idx.push(a - 2, a, a - 1, a, a + 1, a - 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

function uplight(o, x, z, h, k) { for (const s of [-1, 1]) { o.add('blackMetal', cyl(.05, .06, .11, 10), x + s * .5, .05, z + .45 * s).add('ledOut', cyl(.036, .036, .01, 10), x + s * .5, .112, z + .45 * s); const d = [-s * .22, 1, -.2 * s], l = Math.hypot(...d); o.light({ p: [x + s * .5, .16, z + .45 * s], d: d.map(v => v / l), r: .03, I: gold(k), c0: .9, c1: .62, out: 1 }); } }
let tn = 0; function tree(name, x, z, h, r, n) { const o = O(name); put(o, jacaranda(h * 1.12, Math.round(n * .62), ++tn), 0, Y - .02, 0, { ry: tn * 2.4 }); if (z < 2) uplight(o, 0, 0, h, 26); o.col(-.2, -.2, .2, .2).place(x, z); }
function palm(name, x, z, h) {
  const o = O(name), L = [], pts = [[0, Y, 0], [.12, h * .35, .05], [.16, h * .7, .08], [.1, h, .05]]; o.add('palmBark', tube(pts, .15, 14, 16)); for (let i = 0; i < 16; i++) { const t = (i + .5) / 16; o.add('palmBark', torusFlat(.158), .12 * Math.sin(t * 2.4) + .02, h * t, .06 * t, { rx: W }); }
  o.add('bark', sph(.2, 10), .1, h, .05); for (let i = 0; i < 26; i++) { const a = i * 2.4, el = 1.05 - i / 26 * 1.35, len = rnd(1.7, 2.2), P = []; let p = [.1, h + .08, .05], e = el; for (let k = 0; k <= 9; k++) { P.push([...p]); p = [p[0] + Math.cos(a) * Math.cos(e) * len / 9, p[1] + Math.sin(e) * len / 9, p[2] + Math.sin(a) * Math.cos(e) * len / 9]; e -= .17; } o.add('foliageLight', tube(P, .012, 4, 8)); for (let k = 0; k < 17; k++) { const t = .12 + k / 17 * .88, j = Math.min(8, t * 9 | 0), f = t * 9 - j, c = P[j].map((v, q) => v + (P[j + 1][q] - v) * f), d = P[j + 1].map((v, q) => (v - P[j][q]) * 4.5 / len); for (const s of [-1, 1]) L.push({ base: c, dir: [-Math.sin(a) * s + d[0] * .9, d[1] * .8 - .12, Math.cos(a) * s + d[2] * .9], len: .52 * Math.sin(PI * (.16 + t * .74)) + .1, wid: .042, bend: .5, roll: 0 }); } }
  o.add('foliage', leaves(L, 2)); uplight(o, 0, 0, h, 34); o.col(-.2, -.2, .2, .2).place(x, z);
}
const torusFlat = r => new THREE.TorusGeometry(r, .018, 4, 10);
function shrub(name, x, z, r, h, m) {
  const o = O(name), L = [], F = [], bl = m[1] === 'bloom', wh = m[1] === 'bloomWhite', isl = bl ? ISL.green : ISL.olive;
  if (wh) { put(o, model('fern_02', { pick: rnd() < .5 ? /_b$/ : /_c$/, h: h * .95 }), 0, Y, 0, { ry: rnd(0, 6) }); put(o, model('anthurium_botany_01', { pick: /_01_c$/, h: h * .8, tris: 2600 }), r * .5, Y, r * .3, { ry: rnd(0, 6) }); o.col(-r * .6, -r * .6, r * .6, r * .6).place(x, z); return; }
  o.add('hedge', sph(1, 9), 0, 0, 0); o.parts[0][1].scale(r * .6, h * .62, r * .6);
  for (let i = 0; i < 430; i++) { const u = Math.pow(rnd(), .8), t = rnd(0, 6.28), v = Math.sqrt(1 - u * u), q = rnd(.62, 1.05) * (1 + .12 * Math.sin(t * 3 + x)), d = [Math.cos(t) * v + rnd(-.6, .6), u * .7 + rnd(-.2, .7), Math.sin(t) * v + rnd(-.6, .6)], len = bl ? rnd(.09, .15) : rnd(.10, .16); L.push({ base: [Math.cos(t) * v * r * q, u * h * q + Y, Math.sin(t) * v * r * q], dir: d, len, wid: len * (bl ? .55 : .42), roll: rnd(-.9, .9), uv: isl[i % 5], ax: bl ? 'r' : 'd' }); }
  if (bl) for (let i = 0; i < 120; i++) { const u = Math.pow(rnd(.02, 1), .7), t = rnd(0, 6.28), v = Math.sqrt(1 - u * u), c = Math.sin(t * 4 + x * 3) + Math.sin(u * 9 + z); if (c < -.3) continue; const s = rnd(.06, .095), out = [Math.cos(t) * v, u + .25, Math.sin(t) * v], a = rnd(0, 6.28), q = rnd(1.0, 1.12), px = -Math.sin(t), pz = Math.cos(t); F.push({ base: [out[0] * r * q - px * s * .5, u * h * q + Y, out[2] * r * q - pz * s * .5], dir: [px + rnd(-.3, .3), rnd(-.4, .4), pz + rnd(-.3, .3)], side: [-out[0] * u, v, -out[2] * u], len: s, wid: s, uv: ISL.bloom[i % 2], ax: 'r' }); }
  const mt = bl ? 'ph_periwinkle_plant' : 'ph_shrub_04'; o.add(mt, cards(L, [0, 0, 0])); if (F.length) o.add(mt, cards(F, [0, 0, 0])); o.col(-r * .75, -r * .75, r * .75, r * .75).place(x, z);
}
function hedge(name, x0, x1, z, h, d, rot = 0) { const o = O(name), L = [], w = x1 - x0; plain(o, 'hedge', w, h * .93 - Y, d * .8, 0, Y, 0, .55); const n = w * 520 | 0, two = z < 2 && z > -9; for (let i = 0; i < n; i++) { const top = rnd() < .36, back = two && rnd() < .42 ? -1 : 1, x = rnd(-w / 2, w / 2), y = top ? h * .96 : rnd(.0, h), zz = top ? rnd(-d / 2, d / 2) : d / 2 * .9 * back, len = rnd(.075, .135); L.push({ base: [x, y - .05, zz], dir: [rnd(-1, 1), top ? 1 : rnd(-.3, .9), top ? rnd(-.9, .9) : back * rnd(.3, 1)], len, wid: len * .46, roll: rnd(-1, 1), uv: ISL.olive[i % 5], ax: 'd' }); } const g = cards(L, null); o.add('ph_shrub_04', g); o.col(-w / 2, -d / 2, w / 2, d / 2).place((x0 + x1) / 2, z, rot); }
function bench(name, x, z, rot) { const o = O(name); for (const s of [-1, 1]) o.add('curb', lathe([[0, Y], [.2, Y], [.235, .06], [.235, .36], [.2, .42], [0, .42]], 22), s * .98, 0, 0); for (let i = 0; i < 6; i++) o.box('oak', 1.62, .035, .062, 0, .38, -.19 + i * .076, { r: .008, seg: .5 }); for (let i = 0; i < 4; i++) o.box('oak', 1.62, .062, .028, 0, .5 + i * .085, -.23 - i * .018, { r: .008, seg: .5, rx: -.14 }); for (const s of [-1, 1]) o.box('bronze', .04, .44, .03, s * .6, .38, -.25, { rx: -.14, seg: .5 }); o.add('ledOut', new THREE.BoxGeometry(1.5, .012, .02), 0, .35, .1).light({ a: [-.7, .33, .12], b: [.7, .33, .12], I: gold(.8), out: 1 }); o.col(-1.2, -.3, 1.2, .25).place(x, z, rot); }
function parasol(name, x, z) { const o = O(name); o.add('bronze', cyl(.03, .024, 2.6, 10), 0, 1.24, 0).add('curb', cyl(.32, .3, .1, 24), 0, Y + .05, 0); const n = 18, pos = [0, 2.75, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; pos.push(Math.cos(a) * .75, 2.56, Math.sin(a) * .75, Math.cos(a) * 1.45, 2.3, Math.sin(a) * 1.45); } for (let i = 0; i < n; i++) { const a = 1 + i * 2, b = 1 + (i + 1) % n * 2; idx.push(0, b, a, a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); o.add('canvasTop', g); for (let i = 0; i < n; i += 1) { const a = i / n * 2 * PI; o.add('oak', tube([[0, 2.72, 0], [Math.cos(a) * .75, 2.54, Math.sin(a) * .75], [Math.cos(a) * 1.46, 2.29, Math.sin(a) * 1.46]], .011, 4, 5)); } o.add('opal', sph(.07, 12), 0, 2.36, 0).light({ p: [.12, 2.3, 0], r: .06, I: gold(3.4), out: 1 }).light({ p: [-.12, 2.3, 0], r: .06, I: gold(3.4), out: 1 }); o.col(-.2, -.2, .2, .2).place(x, z); }
function bollard(i, x, z) { const o = O('Path_Light_' + i); o.add('bronze', cyl(.04, .04, .56, 12), 0, .22, 0).add('ledOut', cyl(.036, .036, .07, 12), 0, .535, 0).add('bronze', cyl(.07, .07, .022, 16), 0, .58, 0).light({ p: [0, .53, 0], r: .03, I: gold(1.5), out: 1, glow: 1 }).place(x, z); }

function win(o, w, h, x, y, z, lit, v) { // window: glazing with a painted room behind it, frame, mullion
  o.add(lit ? 'winLit' : 'winDark', new THREE.PlaneGeometry(w, h), x, y + h / 2, z + .012, { fit: 1, tile: v });
  for (const s of [-1, 1]) plain(o, 'bronze', .06, h, .09, x + s * w / 2, y, z + .03, 9); plain(o, 'bronze', w, .06, .09, x, y - .03, z + .03, 9); plain(o, 'bronze', w, .06, .09, x, y + h - .03, z + .03, 9); plain(o, 'bronze', .05, h, .07, x + (v & 1 ? -.12 : .14) * w, y, z + .03, 9);
}
function sconce(o, x, y, z, k = 5) { plain(o, 'bronze', .1, .3, .1, x, y - .15, z + .06, 9); for (const s of [-1, 1]) { o.add('ledOut', new THREE.BoxGeometry(.07, .01, .07), x, y + s * .156, z + .06); o.light({ p: [x, y + s * .18, z + .1], d: [0, s * .985, -.17], r: .02, I: gold(k), c0: .93, c1: .45, out: 1 }); } }
function balcony(o, x, y, w, d, z) { plain(o, 'facade', w, .26, d, x, y - .26, z + d / 2, 1.2); plain(o, 'bronze', w, .045, .05, x, y + 1.02, z + d - .04, 9); for (const s of [-1, 1]) plain(o, 'bronze', .05, .045, d, x + s * (w / 2 - .03), y + 1.02, z + d / 2, 9); const n = Math.ceil(w / .28); for (let i = 0; i <= n; i++) plain(o, 'bronze', .016, 1.02, .016, x - w / 2 + .03 + i * (w - .06) / n, y, z + d - .04, 9); }
function face(o, L, F, y0, fh, seed, bays, first = 0) { // white frame, brown bays, staggered balconies
  const bw = (L - 1.6) / bays, X = i => -L / 2 + 1.1 + bw * (i + .5) - .3; let q = seed;
  for (let i = 0; i < bays; i++) if (i % 3 === 1) plain(o, 'panelBrown', bw * .98, F * fh, .07, X(i), y0, .035, 1.1);
  for (let f = 0; f < F; f++) for (let i = 0; i < bays; i++) { q = (q * 73 + 41) % 997; const y = y0 + f * fh, wide = i % 3 === 2, z = i % 3 === 1 ? .07 : 0, bal = (f + first) > 0 && (wide || (i % 3 === 0 && (f + i) % 2)); win(o, wide ? bw * .7 : bw * .56, bal ? 2.25 : 1.6, X(i), y + (bal ? .06 : .72), z, q % 10 < 7, q % 4); if (bal) balcony(o, X(i) + (wide ? bw * .3 : 0), y, wide ? bw * 1.5 : bw * .96, 1.35, 0); if (i % 3 === 0 && f % 2 === 0) sconce(o, X(i) - bw * .44, y + 1.9, 0); if (i % 3 === 2 && f % 2 === 1) sconce(o, X(i) + bw * .44, y + 1.9, 0); }
}
function block(name, x, z, rot, L, F, seed) { const o = O(name), fh = 3.1, h = F * fh, D = 11; plain(o, 'facade', L, h + .1, D, 0, -.15, -D / 2, .65); plain(o, 'facade', .45, h + 2.6, 2, -L / 2 - .05, -.1, .3, 1); plain(o, 'facade', L + .5, .42, D * .55, .0, h + 2.4, -D * .2 + 1, 1); plain(o, 'facade', .45, 2.5, 2, L / 2 + .05, h, .3, 1); plain(o, 'panelBrown', L * .66, 2.4, 4, -L * .08, h, -4.2, 1.2); for (let i = 0; i < 4; i++) win(o, 1.7, 1.75, -L * .33 + i * L * .17, h + .25, -2.2, i % 4 !== 2, i); balcony(o, 0, h, L - .6, .3, -.3); face(o, L, F, 0, fh, seed, 6); for (let i = 0; i < 4; i++) sconce(o, -L / 2 + L * (i + .5) / 4 + .6, h + 1.5, -2.2, 4); o.place(x, z, rot); const c = Math.abs(rot) === W ? [x, z] : null; map.blocks.push(c ? (rot > 0 ? [x - D, z - L / 2, x, z + L / 2] : [x, z - L / 2, x + D, z + L / 2]) : Math.abs(rot) > 3 ? [x - L / 2, z, x + L / 2, z + D] : [x - L / 2, z - D, x + L / 2, z]); }
function own() { // the floors above and the outside of our own building
  const o = O('Own_Building'); for (const [a, b, c, d] of [[2.02, 0, 14.57, 7.53], [0, 1.66, 4.25, 8.84], [8.54, 7.5, 14.57, 9.72]]) plain(o, 'facade', c - a, 12.6, d - b, (a + c) / 2, H + .012, (b + d) / 2, .5); o.place(0, 0);
  const f = O('Own_Building_Front'); face(f, 12.4, 4, H + .25, 3.1, 19, 4); plain(f, 'facade', .4, 15.6, 1.5, 6.25, H + .05, .3, 1); plain(f, 'facade', 13.2, .42, 5, 0, 18.2, -.8, 1); for (const x of [-2.18, 4.35]) sconce(f, x, 1.95, 0, 3.2); f.place(8.25, -.005, S);
  const p = O('Own_Building_Cladding'); plain(p, 'panelBrown', 1.7, H + .1, .04, 10.35, -.05, -.022, .45); plain(p, 'panelBrown', 1.45, H + .1, .04, 6.78, -.05, -.022, .45); p.place(0, 0);
}
