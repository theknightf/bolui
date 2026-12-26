// node build.mjs [quality 0.1..1]  -> ../model/*.glb, ../model/lightmap.png, ../model/tour.json
import { Worker } from 'node:worker_threads';
import fs from 'node:fs'; import os from 'node:os'; import sharp from 'sharp';
import { Document, NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, textureCompress, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { shell, rooms, openings, walls, H } from './plan.mjs';
import { objects, lights, colliders, mats, finalize } from './kit.mjs';
import { skirting } from './scene.mjs';
import { map as gardenMap, clash, inPlaza, poolEdges } from './garden.mjs';
const Q = +(process.argv[2] ?? 1), DENS = Q >= 1 ? 44 : Q > .3 ? 20 : 12, LMW = Q >= 1 ? 2048 : 1024, BMAX = 6, OUTK = .42;
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', ...a);
const isOut = r => r === 'Out' || r === 'Terrace' || r === 'Garden', MN = Object.keys(mats), MI = Object.fromEntries(MN.map((n, i) => [n, i]));
const quads = shell(); skirting(quads, r => ['Bath', 'MasterWC', 'GuestWC'].includes(r));

// ---- lightmap charts for floors, walls, ceilings
const charts = new Map();
for (const q of quads) { const k = [q.room, q.axis, q.sign, q.plane.toFixed(3)].join('|'); let c = charts.get(k); if (!c) charts.set(k, c = { q: [], a0: 1e9, a1: -1e9, b0: 1e9, b1: -1e9, room: q.room }); c.q.push(q); c.a0 = Math.min(c.a0, q.a0); c.a1 = Math.max(c.a1, q.a1); c.b0 = Math.min(c.b0, q.b0); c.b1 = Math.max(c.b1, q.b1); q.chart = c; }
const cl = [...charts.values()]; for (const c of cl) { const d = c.room === 'Out' ? 9 : DENS; c.w = Math.max(2, Math.ceil((c.a1 - c.a0) * d) + 1); c.h = Math.max(2, Math.ceil((c.b1 - c.b0) * d) + 1); }
cl.sort((a, b) => b.h - a.h); // skyline packing
const sky = [[0, 0, LMW]]; let LMH = 0;
for (const c of cl) { const w = c.w + 2, h = c.h + 2; let best = null; for (let i = 0; i < sky.length; i++) { const x = sky[i][0]; if (x + w > LMW) break; let y = 0, r = w; for (let j = i; r > 0; j++) { y = Math.max(y, sky[j][1]); r -= sky[j][2]; } if (!best || y < best[1]) best = [x, y]; } const [x, y] = best; c.x = x + 1; c.y = y + 1; LMH = Math.max(LMH, y + h); const nx = []; for (const s of sky) { const a = s[0], b = a + s[2]; if (b <= x || a >= x + w) nx.push(s); else { if (a < x) nx.push([a, s[1], x - a]); if (b > x + w) nx.push([x + w, s[1], b - x - w]); } } nx.push([x, y + h, w]); nx.sort((p, q) => p[0] - q[0]); sky.splice(0, sky.length, ...nx); }
LMH = Math.ceil(LMH / 4) * 4; log('lightmap', LMW, LMH, 'charts', cl.length);
const w3 = (q, a, b) => q.axis === 0 ? [q.plane, b, a] : q.axis === 1 ? [a, q.plane, b] : [a, b, q.plane];

// ---- mesh list
// two steps so a failure while packing never loses the light: `build.mjs Q` traces and saves, `build.mjs Q pack` writes the files
// `build.mjs Q day [fast]` redoes only the daylight inside the rooms and keeps the garden
const DAY = process.argv[3] === 'day', FAST = process.argv[4] === 'fast', PATCH = process.argv[3] === 'patch', PACK = process.argv[3] === 'pack', STORE = s => `D:/boulevard-assets/bake-${Q}-${s}.bin`; sharp.concurrency(1); sharp.cache(false);
const meshes = []; // {room, obj, mat, position, normal, uv, index, uv1?, out}
const sh = new Map();
for (const q of quads) {
  const kind = q.axis === 1 ? (q.sign > 0 ? (q.plane === 0 ? 'Floor' : 'Sills') : 'Ceiling') : 'Walls', k = q.room + '|' + kind + '|' + q.mat; let m = sh.get(k); if (!m) { sh.set(k, m = { room: q.room, obj: kind, mat: q.mat, position: [], normal: [], uv: [], index: [], uv1: [], lm: [] }); }
  const c = q.chart, b = m.position.length / 3, n = [0, 0, 0]; n[q.axis] = q.sign; const s = mats[q.mat].size;
  for (const [a, d] of [[q.a0, q.b0], [q.a1, q.b0], [q.a0, q.b1], [q.a1, q.b1]]) { m.position.push(...w3(q, a, d)); m.normal.push(...n); m.uv.push(a / s[0], (q.axis === 1 ? d : H - d) / s[1]); const X = c.x + (a - c.a0) / (c.a1 - c.a0) * (c.w - 1), Y = c.y + (d - c.b0) / (c.b1 - c.b0) * (c.h - 1); m.lm.push(X, Y); m.uv1.push((X + .5) / LMW, (Y + .5) / LMH); }
  (q.axis === 2 ? q.sign > 0 : q.sign < 0) ? m.index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) : m.index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
}
meshes.push(...sh.values());
let flipped = 0;
for (const o of objects) for (const p of finalize(o)) {
  const { position: A, normal: Nn, index: I } = p; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nx * (Nn[a] + Nn[b] + Nn[c]) + ny * (Nn[a + 1] + Nn[b + 1] + Nn[c + 1]) + nz * (Nn[a + 2] + Nn[b + 2] + Nn[c + 2]) < -1e-12) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; flipped++; } }
  for (const v of A) if (!Number.isFinite(v)) throw Error('NaN in ' + o.name + ' ' + p.mat);
  meshes.push({ room: o.room, obj: o.name, o, ...p });
}
let TC = 0, VC = 0; for (const m of meshes) { TC += m.index.length / 3; VC += m.position.length / 3; } log('objects', objects.length, 'meshes', meshes.length, 'tris', TC, 'verts', VC, 'lights', lights.length, 'flipped', flipped);

// ---- bake points
const PP = [], PN = [], PF = [], key = new Map();
for (const m of meshes) if (!m.uv1) {
  const cl = m.o.closed, two = mats[m.mat].two ? 1 : 0, out = isOut(m.room) ? 2 : 0; m.pt = new Int32Array(m.position.length / 3); key.clear();
  for (let i = 0; i < m.pt.length; i++) { let [x, y, z] = m.position.subarray(i * 3, i * 3 + 3), [a, b, c] = m.normal.subarray(i * 3, i * 3 + 3); if (cl) { x = m.o.hinge[0] - x; z = m.o.hinge[1] + .06 - z; a = -a; c = -c; } const k = `${Math.round(x * 5e3)},${Math.round(y * 5e3)},${Math.round(z * 5e3)},${Math.round(a * 9)},${Math.round(b * 9)},${Math.round(c * 9)}`; let p = key.get(k); if (p === undefined) { p = PF.length; key.set(k, p); PP.push(x, y, z); PN.push(a, b, c); PF.push(two | out | (out && /^(facade|panelBrown|paving|pavers|coping)$/.test(m.mat) ? 4 : 0)); } m.pt[i] = p; }
}
const vEnd = PF.length, texel = new Int32Array(new SharedArrayBuffer(LMW * LMH * 4)).fill(-1);
for (const c of cl) { const q0 = c.q[0], n = [0, 0, 0]; n[q0.axis] = q0.sign; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { let a = c.a0 + (c.a1 - c.a0) * x / (c.w - 1), b = c.b0 + (c.b1 - c.b0) * y / (c.h - 1); const g = .75 / DENS, q = c.q.find(q => a > q.a0 - g && a < q.a1 + g && b > q.b0 - g && b < q.b1 + g); if (!q) continue; const i = .004; a = Math.min(q.a1 - i, Math.max(q.a0 + i, a)); b = Math.min(q.b1 - i, Math.max(q.b0 + i, b)); texel[(c.y + y) * LMW + c.x + x] = PF.length; PP.push(...w3(q, a, b)); PN.push(...n); PF.push(isOut(c.room) ? 2 : 0); } }
const NP = PF.length, sab = (T, a) => { const r = new T(new SharedArrayBuffer((a.length ?? a) * T.BYTES_PER_ELEMENT)); if (a.length) r.set(a); return r; }; log('points', NP, 'vertex', vEnd, 'texel', NP - vEnd);

if (process.argv[3] === 'points') { fs.writeFileSync('D:/boulevard-assets/points-1.bin', Buffer.concat([Float32Array.from(PP), Float32Array.from(PN)].map(a => Buffer.from(a.buffer)))); log('points saved'); process.exit(0); }
// ---- BVH (binned SAH)
let cast = 0; if (!PACK) for (const m of meshes) if (!mats[m.mat].noCast) cast += m.index.length / 3;
const tp = new Float32Array(cast * 9), tm = new Uint16Array(cast), tpt = new Int32Array(cast * 3), tl = new Float32Array(cast * 6), to = new Uint8Array(cast); let t = 0;
if (!PACK) for (const m of meshes) if (!mats[m.mat].noCast) for (let i = 0; i < m.index.length; i += 3, t++) { tm[t] = MI[m.mat]; to[t] = isOut(m.room) ? 1 : 0; for (let k = 0; k < 3; k++) { const v = m.index[i + k]; for (let q = 0; q < 3; q++) tp[t * 9 + k * 3 + q] = m.pt ? PP[m.pt[v] * 3 + q] : m.position[v * 3 + q]; tpt[t * 3 + k] = m.pt ? m.pt[v] : -1; if (m.lm) { tl[t * 6 + k * 2] = m.lm[v * 2]; tl[t * 6 + k * 2 + 1] = m.lm[v * 2 + 1]; } } }
const bb = new Float32Array(cast * 6), cen = new Float32Array(cast * 3), ord = new Uint32Array(cast);
for (let i = 0; i < cast; i++) { ord[i] = i; for (let q = 0; q < 3; q++) { const a = tp[i * 9 + q], b = tp[i * 9 + 3 + q], c = tp[i * 9 + 6 + q]; bb[i * 6 + q] = Math.min(a, b, c) - 1e-5; bb[i * 6 + 3 + q] = Math.max(a, b, c) + 1e-5; cen[i * 3 + q] = (a + b + c) / 3; } }
const nb = [], ni = [], nax = [];
(function build(lo, hi) {
  const id = nax.length; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = lo; i < hi; i++) { const o = ord[i]; for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], bb[o * 6 + q]); b[q + 3] = Math.max(b[q + 3], bb[o * 6 + 3 + q]); cb[q] = Math.min(cb[q], cen[o * 3 + q]); cb[q + 3] = Math.max(cb[q + 3], cen[o * 3 + q]); } }
  nb.push(...b); ni.push(lo, hi - lo); nax.push(0); if (hi - lo <= 4) return;
  let best = 1e30, ba = -1, bs = 0; const NB = 14, ar = b => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  for (let q = 0; q < 3; q++) { const e = cb[q + 3] - cb[q]; if (e < 1e-6) continue; const bins = Array.from({ length: NB }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]); const k = NB / e * .9999; for (let i = lo; i < hi; i++) { const o = ord[i], B = bins[(cen[o * 3 + q] - cb[q]) * k | 0]; for (let z = 0; z < 3; z++) { if (bb[o * 6 + z] < B[z]) B[z] = bb[o * 6 + z]; if (bb[o * 6 + 3 + z] > B[z + 3]) B[z + 3] = bb[o * 6 + 3 + z]; } B[6]++; } const R = [], acc = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0], un = (a, b) => { for (let z = 0; z < 3; z++) { a[z] = Math.min(a[z], b[z]); a[z + 3] = Math.max(a[z + 3], b[z + 3]); } a[6] += b[6]; }; let a = acc(); for (let i = NB - 1; i > 0; i--) { un(a, bins[i]); R[i] = ar(a) * a[6]; } a = acc(); for (let i = 1; i < NB; i++) { un(a, bins[i - 1]); const c = ar(a) * a[6] + R[i]; if (a[6] && a[6] < hi - lo && c < best) { best = c; ba = q; bs = cb[q] + i / k; } } }
  if (ba < 0) { return; } let i = lo, j = hi - 1; while (i <= j) { if (cen[ord[i] * 3 + ba] < bs) i++; else { const q = ord[i]; ord[i] = ord[j]; ord[j--] = q; } } if (i === lo || i === hi) return;
  nax[id] = ba; build(lo, i); ni[id * 2] = nax.length; ni[id * 2 + 1] = 0; build(i, hi);
})(0, cast);
const re = (T, a, n) => { const r = sab(T, a.length); for (let i = 0; i < cast; i++) for (let k = 0; k < n; k++) r[i * n + k] = a[ord[i] * n + k]; return r; };
const rp = re(Float32Array, tp, 9); for (let i = 0; i < cast; i++) for (let k = 3; k < 9; k++) rp[i * 9 + k] -= rp[i * 9 + k % 3]; log('bvh nodes', nax.length, 'tris', cast);

// ---- trace
const keep = new Uint8Array(new SharedArrayBuffer(NP)), oldAt = PATCH ? new Int32Array(NP).fill(-1) : null;
if (PATCH) { const b = fs.readFileSync('D:/boulevard-assets/points-old.bin'), f = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = f.length / 6, H = new Map(), key = (P, N, i) => (Math.round(P[i] * 2e3) * 73856093 ^ Math.round(P[i + 1] * 2e3) * 19349663 ^ Math.round(P[i + 2] * 2e3) * 83492791 ^ Math.round(N[i] * 9) * 2654435 ^ Math.round(N[i + 1] * 9) * 40503 ^ Math.round(N[i + 2] * 9) * 9176) | 0, oN = f.subarray(n * 3), nx = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const k = key(f, oN, i * 3), h = H.get(k); if (h !== undefined) nx[i] = h; H.set(k, i); } const vox = new Set(), V = .25, vk = (x, y, z) => x * 4000003 + y * 2003 + z; let fresh = 0;
  for (let i = 0; i < NP; i++) { let h = H.get(key(PP, PN, i * 3)) ?? -1; while (h >= 0) { let d = 0; for (let k = 0; k < 3; k++) d += Math.abs(f[h * 3 + k] - PP[i * 3 + k]) + .02 * Math.abs(oN[h * 3 + k] - PN[i * 3 + k]); if (d < .004) break; h = nx[h]; } if (h >= 0) { oldAt[i] = h; keep[i] = 1; } else { fresh++; const c = [0, 1, 2].map(k => Math.floor(PP[i * 3 + k] / V)); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) vox.add(vk(c[0] + x, c[1] + y, c[2] + z)); } }
  const DIRTY = fs.existsSync('dirty.json') ? JSON.parse(fs.readFileSync('dirty.json')) : [], shaded = i => PF[i] & 2 && PP[i * 3 + 1] < 2.2 && DIRTY.some(([ax, az, bx, bz, r]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((PP[i * 3] - ax) * dx + (PP[i * 3 + 2] - az) * dz) / (dx * dx + dz * dz + 1e-6))); return Math.hypot(PP[i * 3] - ax - t * dx, PP[i * 3 + 2] - az - t * dz) < r; });
  let near = 0; for (let i = 0; i < NP; i++) if (keep[i] && (shaded(i) || vox.has(vk(...[0, 1, 2].map(k => Math.floor(PP[i * 3 + k] / V)))))) { keep[i] = 0; near++; } log('new points', fresh, 'beside them', near, 'kept', NP - fresh - near); }
const nrm = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
const windows = openings.filter(o => o.kind === 'window' || o.kind === 'slider').map(o => { const [x0, z0, x1, z1] = o.r, ax = x1 - x0 > z1 - z0, w = ax ? x1 - x0 : z1 - z0, h = o.y[1] - o.y[0], R = rooms[o.room].r, s = ax ? Math.sign((R[1] + R[3]) / 2 - z0) : Math.sign((R[0] + R[2]) / 2 - x0); return { c: [(x0 + x1) / 2, (o.y[0] + o.y[1]) / 2, (z0 + z1) / 2], n: ax ? [0, 0, s] : [s, 0, 0], u: ax ? [1, 0, 0] : [0, 0, 1], w: w - .06, h: h - .06, A: w * h }; });
const shared = { vEnd, keep, pos: rp, nb: sab(Float32Array, nb), ni: sab(Int32Array, ni), nax: sab(Uint8Array, nax), triMat: re(Uint16Array, tm, 1), triPts: re(Int32Array, tpt, 3), triLm: re(Float32Array, tl, 6), triOut: re(Uint8Array, to, 1), matAlb: sab(Float32Array, MN.flatMap(n => mats[n].metal > .5 ? mats[n].avg.map(v => v * .6) : mats[n].avg)), matTwo: sab(Uint8Array, MN.map(n => mats[n].two ? 1 : 0)), matCov: sab(Float32Array, MN.map(n => n === 'sheer' ? .32 : !mats[n].cut ? 1 : /jacaranda/.test(n) ? .34 : /shrub_04|periwinkle/.test(n) ? .6 : .85)), P: sab(Float32Array, PP), N: sab(Float32Array, PN), F: sab(Uint8Array, PF), B0: sab(Float32Array, NP * 3), B1: sab(Float32Array, NP * 3), D: sab(Float32Array, NP * 3), valid: sab(Uint8Array, NP).fill(1), texel, hq: Q >= 1 ? 1 : 0, lmW: LMW, day: DAY ? 1 : 0, thin: sab(Uint8Array, MN.map(n => mats[n].cut ? 1 : 0)), lights: lights.map(({ p, a, b, d, r, I, c0, c1, out }) => ({ p, a, b, d, r, I, c0, c1, out: out ? 1 : 0, n: out ? 5 : a ? Math.max(6, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * (Q >= 1 ? 7 : 3))) : 0 })), windows, sun: { d: nrm([.42, .74, -.80]), c: [15, 13.2, 10.6] }, skyK: 2.5 };
if (shared.matAlb.length !== MN.length * 3 || !shared.matAlb.every(Number.isFinite)) throw Error('bad colour table: ' + MN.filter(n => !mats[n].avg?.every(Number.isFinite)));
const nW = PACK ? 0 : Math.max(2, os.cpus().length - 2), ws = Array.from({ length: nW }, () => new Worker(new URL('./bake-worker.mjs', import.meta.url), { workerData: shared }));
const run = (o) => new Promise((ok, no) => { let a = 0, live = 0; const CH = 3000; const next = w => { if (a >= NP) return live || ok(); const b = Math.min(NP, a + CH); live++; w.postMessage({ ...o, a, b }); a = b; }; for (const w of ws) { w.removeAllListeners(); w.on('error', no); w.on('message', () => { live--; next(w); }); next(w); } });

const PLAN = { A: Q >= 1 ? [[24, 12, 4], [48, 16, 5], [150, 40, 8]] : [[16, 6, 3], [44, 18, 3]], B: Q >= 1 ? [[24, 10, 0], [48, 14, 0], [140, 40, 0]] : [[16, 6, 0], [44, 18, 0]] }, baked = {}, ok = shared.valid;
for (const set of ['A', 'B']) {
  if (process.argv[3] === 'fix') { ok.fill(1); if (set === 'A') { await run({ job: 'hidden', set }); globalThis.HID = ok.slice(); let h = 0; for (const v of HID) if (!v) h++; log('hidden wall points', h); } const b = fs.readFileSync(STORE(set)); await finish(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), HID.slice(), set); continue; }
  if (PATCH && process.argv[4] && process.argv[4] !== set) continue;
  if (PACK) { const b = fs.readFileSync(STORE(set)); baked[set] = new Float32Array(b.buffer, b.byteOffset, b.length / 4); if (baked[set].length !== NP * 3) throw Error('saved light does not match this scene'); if (set === 'A') softBeds(baked.A); continue; }
  // STATS
  let OLD; if (PATCH) { const b = fs.readFileSync(`D:/boulevard-assets/old-${set}.bin`); OLD = new Float32Array(b.buffer, b.byteOffset, b.length / 4); shared.B0.fill(0); shared.B1.fill(0); shared.D.fill(0); for (let i = 0; i < NP; i++) if (oldAt[i] >= 0) for (let k = 0; k < 3; k++) shared.B0[i * 3 + k] = shared.B1[i * 3 + k] = OLD[oldAt[i] * 3 + k] / (set === 'A' && PF[i] & 2 ? OUTK : 1); }
  if (DAY) { if (set === 'B') continue; const b = fs.readFileSync(STORE('A')), E = new Float32Array(b.buffer, b.byteOffset, b.length / 4); if (E.length !== NP * 3) throw Error('saved light does not match this scene'); for (let i = 0; i < NP; i++) if (PF[i] & 2) for (let k = 0; k < 3; k++) shared.B0[i * 3 + k] = shared.B1[i * 3 + k] = E[i * 3 + k] / OUTK; }
  ok.fill(1); await run({ job: 'direct', pass: 0, set }); log(set, 'direct'); let pass = 1;
  for (const [n, nOut, wn] of PATCH ? (set === 'A' ? [[32, 24, 4], [120, 64, 7]] : [[32, 24, 0], [120, 64, 0]]) : FAST ? [[16, 0, 4], [44, 0, 5]] : DAY ? [[24, 0, 4], [72, 0, 7]] : PLAN[set]) { await run({ job: 'gather', pass, n, nOut, wn, set }); log(set, 'bounce', pass); pass++; }
  const B = baked[set] = Float32Array.from(pass - 1 & 1 ? shared.B1 : shared.B0); if (set === 'A') for (let i = 0; i < NP; i++) if (PF[i] & 2) for (let k = 0; k < 3; k++) B[i * 3 + k] *= OUTK;
  const seen = new Set(); for (const m of meshes) if (m.mat === 'shade') for (const p of m.pt) if (!seen.has(p)) { seen.add(p); for (let k = 0; k < 3; k++) B[p * 3 + k] *= .11; }
  { let bad = 0; for (const v of B) if (!Number.isFinite(v)) bad++; if (bad) throw Error(bad + ' invalid light values in ' + set); }
  if (DAY || PATCH) { quiet(B, shared.D, ok); log('noise removed'); }
  if (PATCH) await run({ job: 'hidden', set });
  if (PATCH) for (let i = 0; i < NP; i++) if (keep[i]) for (let k = 0; k < 3; k++) B[i * 3 + k] = OLD[oldAt[i] * 3 + k];
  await finish(B, ok.slice(), set); fs.writeFileSync(STORE(set), Buffer.from(B.buffer, B.byteOffset, B.byteLength));
}
if (!PACK) { log('light saved'); process.exit(0); }
ws.forEach(w => w.terminate());

// ---- repair hidden samples, smooth, encode
function enc(v) { return Math.cbrt(Math.min(1, Math.max(0, v) / BMAX)); }
// Direct sun keeps its sharp edge; only the bounced and sky light is smoothed, guided by how noisy each spot is.
function quiet(B, D, ok) {
  const I = new Float32Array(B.length); for (let i = 0; i < B.length; i++) I[i] = Math.max(0, B[i] - D[i]);
  for (const c of cl) { if (isOut(c.room)) continue; const { w, h } = c, n = w * h, id = new Int32Array(n); let a = new Float32Array(n * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = texel[(c.y + y) * LMW + c.x + x], i = y * w + x; id[i] = p >= 0 && ok[p] ? p : -1; if (id[i] >= 0) for (let k = 0; k < 3; k++) a[i * 3 + k] = I[p * 3 + k]; }
    const sd = new Float32Array(n), lum = i => a[i * 3] * .3 + a[i * 3 + 1] * .6 + a[i * 3 + 2] * .1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (id[y * w + x] < 0) continue; let s = 0, q = 0, m = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h || id[Y * w + X] < 0) continue; const l = lum(Y * w + X); s += l; q += l * l; m++; } sd[y * w + x] = Math.sqrt(Math.max(0, q / m - (s / m) ** 2)) + .02 * s / m + 1e-5; }
    const K = [1, 4, 6, 4, 1]; [1, 2, 4, 8].forEach((st, pass) => { const o = a.slice(), f = [3, 2, 1.4, 1][pass]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (id[i] < 0) continue; const l0 = lum(i), sg = sd[i] * f; let W = 0, r = 0, g = 0, b = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const X = x + u * st, Y = y + v * st; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (id[j] < 0) continue; const d = (lum(j) - l0) / sg, t = K[u + 2] * K[v + 2] * Math.exp(-.5 * d * d); W += t; r += a[j * 3] * t; g += a[j * 3 + 1] * t; b += a[j * 3 + 2] * t; } o[i * 3] = r / W; o[i * 3 + 1] = g / W; o[i * 3 + 2] = b / W; } a = o; });
    for (let i = 0; i < n; i++) if (id[i] >= 0) for (let k = 0; k < 3; k++) B[id[i] * 3 + k] = a[i * 3 + k] + D[id[i] * 3 + k]; }
  for (const m of meshes) { if (!m.pt || isOut(m.room)) continue; for (let it = 0; it < 4; it++) { const S = new Map(); for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const p = m.pt[m.index[i + k]], q = m.pt[m.index[i + (k + 1) % 3]]; if (p === q || !ok[p] || !ok[q]) continue; const P3 = p * 3, Q3 = q * 3; if (PN[P3] * PN[Q3] + PN[P3 + 1] * PN[Q3 + 1] + PN[P3 + 2] * PN[Q3 + 2] < .75 || Math.hypot(PP[P3] - PP[Q3], PP[P3 + 1] - PP[Q3 + 1], PP[P3 + 2] - PP[Q3 + 2]) > .22) continue; for (const [a, b] of [[P3, Q3], [Q3, P3]]) { const v = S.get(a) || S.set(a, [0, 0, 0, 0]).get(a); for (let z = 0; z < 3; z++) v[z] += I[b + z]; v[3]++; } } for (const [a, v] of S) for (let z = 0; z < 3; z++) I[a + z] = I[a + z] * .4 + v[z] / v[3] * .6; } }
  for (let i = 0; i < vEnd; i++) if (ok[i] && !(PF[i] & 2)) for (let k = 0; k < 3; k++) B[i * 3 + k] = I[i * 3 + k] + D[i * 3 + k];
}
// the edge of a sun patch on bedding follows the cloth grid; a few neighbour averages turn the steps into a soft penumbra
function softBeds(B) { for (const m of meshes) { if (!m.pt || !/^Bed/.test(m.obj) || !/linen|boucle|^bed|throw/.test(m.mat)) continue; for (let it = 0; it < 1; it++) { const S = new Map(); for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const p = m.pt[m.index[i + k]] * 3, q = m.pt[m.index[i + (k + 1) % 3]] * 3; if (p === q || PN[p] * PN[q] + PN[p + 1] * PN[q + 1] + PN[p + 2] * PN[q + 2] < .6 || Math.hypot(PP[p] - PP[q], PP[p + 1] - PP[q + 1], PP[p + 2] - PP[q + 2]) > .25) continue; for (const [a, b] of [[p, q], [q, p]]) { const v = S.get(a) || S.set(a, [0, 0, 0, 0]).get(a); for (let z = 0; z < 3; z++) v[z] += Math.cbrt(B[b + z]); v[3]++; } } for (const [a, v] of S) for (let z = 0; z < 3; z++) B[a + z] = (Math.cbrt(B[a + z]) * .45 + v[z] / v[3] * .55) ** 3; } } }
async function finish(B, ok, set) {
for (const m of meshes) if (m.pt) { for (let it = 0; it < 4; it++) { const fix = []; for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.pt[m.index[i + k]]; if (ok[a]) continue; for (const q of [1, 2]) { const b = m.pt[m.index[i + (k + q) % 3]]; if (ok[b]) fix.push([a, b]); } } if (!fix.length) break; const s = new Map(); for (const [a, b] of fix) { const v = s.get(a) || s.set(a, [0, 0, 0, 0]).get(a); for (let k = 0; k < 3; k++) v[k] += B[b * 3 + k]; v[3]++; } for (const [a, v] of s) { for (let k = 0; k < 3; k++) B[a * 3 + k] = v[k] / v[3]; ok[a] = 1; } } }
let lm = new Float32Array(LMW * LMH * 4);
for (let i = 0; i < LMW * LMH; i++) { const p = texel[i]; if (p >= 0 && ok[p]) { for (let k = 0; k < 3; k++) lm[i * 4 + k] = enc(B[p * 3 + k]); lm[i * 4 + 3] = 1; } }
{ const o = lm.slice(); for (const c of cl) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const i = ((c.y + y) * LMW + c.x + x) * 4; if (!lm[i + 3]) continue; const s = [0, 0, 0]; let w = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { if (x + u < 0 || y + v < 0 || x + u >= c.w || y + v >= c.h) continue; const j = i + (v * LMW + u) * 4; if (!lm[j + 3]) continue; const d = lm[j + 1] - lm[i + 1], g = Math.exp(-(u * u + v * v) / 3 - d * d / .0009); w += g; for (let k = 0; k < 3; k++) s[k] += lm[j + k] * g; } for (let k = 0; k < 3; k++) o[i + k] = s[k] / w; } lm = o; }
for (let it = 0; it < 40; it++) { const o = lm.slice(); let n = 0; for (let y = 0; y < LMH; y++) for (let x = 0; x < LMW; x++) { const i = (y * LMW + x) * 4; if (lm[i + 3]) continue; let s = [0, 0, 0], w = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= LMW || Y >= LMH) continue; const j = (Y * LMW + X) * 4; if (lm[j + 3]) { w++; for (let k = 0; k < 3; k++) s[k] += lm[j + k]; } } if (w) { for (let k = 0; k < 3; k++) o[i + k] = s[k] / w; o[i + 3] = 1; n++; } } lm = o; if (!n) break; }
const px = Buffer.alloc(LMW * LMH * 3); for (let i = 0; i < LMW * LMH; i++) for (let k = 0; k < 3; k++) px[i * 3 + k] = Math.min(255, Math.max(0, Math.floor(lm[i * 4 + k] * 255 + Math.random())));
await sharp(px, { raw: { width: LMW, height: LMH, channels: 3 } }).png({ compressionLevel: 9 }).toFile(`D:/boulevard-assets/light-${Q}-${set}.png`); log(set, 'lightmap saved');
}

// ---- GLB
const BIG = new Set(['oakFloor', 'stoneFloor', 'bathFloor', 'travWall', 'tileWall', 'paving', 'pavers', 'kerb', 'grass', 'oak', 'walnut', 'marble']), TX = {}; for (const m of new Set(meshes.map(m => mats[m.mat].tex).filter(Boolean))) for (const k of ['c', 'n', 'r']) { const n = m + '_' + k, png = fs.existsSync(`out/tex/${n}.png`), f = `out/tex/${n}.${png ? 'png' : 'jpg'}`; if (!fs.existsSync(f)) continue; const cap = /^art|^win/.test(m) ? 1024 : k === 'r' ? 512 : k === 'n' ? (/^(bedlinen|pavers)$/.test(m) ? 2048 : 1024) : BIG.has(m) ? 2048 : /^ph_/.test(m) && !png ? 512 : 1024; const s = sharp(f).resize(cap, cap, { fit: 'inside', withoutEnlargement: true }); TX[n] = { png, b: await (png ? s.png() : s.jpeg({ quality: 93, chromaSubsampling: '4:4:4' })).toBuffer() }; }
const doc = new Document(); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); const buf = doc.createBuffer(), scn = doc.createScene('Type U Apartment'), root = doc.createNode('Apartment_Type_U'); scn.addChild(root);
const tex = {}, T = n => tex[n] ||= doc.createTexture(n).setMimeType(TX[n].png ? 'image/png' : 'image/jpeg').setImage(TX[n].b), GM = {};
const gm = n => { if (GM[n]) return GM[n]; const m = mats[n], g = doc.createMaterial(n).setBaseColorFactor([...m.color, m.opacity]).setRoughnessFactor(m.rough).setMetallicFactor(m.metal).setDoubleSided(m.two); if (m.opacity < 1) g.setAlphaMode('BLEND'); if (m.cut) g.setAlphaMode('MASK').setAlphaCutoff(.4); if (m.emissive) { const k = Math.max(1, ...m.emissive); g.setEmissiveFactor(m.emissive.map(v => v / k)); g.setExtras({ emissiveStrength: k }); } if (m.et) g.setEmissiveTexture(T(m.tex + '_c')); if (m.tex) { g.setBaseColorTexture(T(m.tex + '_c')); if (m.maps) { g.setNormalTexture(T(m.tex + '_n')).setNormalScale(m.nk).setMetallicRoughnessTexture(T(m.tex + '_r')); g.setRoughnessFactor(['drape', 'sheer'].includes(n) ? 1 : 1); } } return GM[n] = g; };
const RN = {}, ON = {}; const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
for (const m of meshes) {
  const rn = RN[m.room] ||= (() => { const n = doc.createNode(m.room === 'Out' ? 'Building_Exterior' : 'Room_' + m.room); root.addChild(n); return n; })(); const ok = m.room + '/' + m.obj;
  const on = ON[ok] ||= (() => { const n = doc.createNode(m.obj + (m.o ? '' : '_' + m.room)), me = doc.createMesh(n.getName()); if (m.o?.closed) { n.setTranslation([m.o.hinge[0], 0, m.o.hinge[1] + .06]).setRotation([0, 1, 0, 0]); const c = doc.createNode(m.obj + '_Leaf').setMesh(me); n.addChild(c); } else n.setMesh(me); rn.addChild(n); return { n, me }; })();
  const pr = doc.createPrimitive().setMaterial(gm(m.mat)).setAttribute('POSITION', acc('VEC3', Float32Array.from(m.position, v => Math.round(v * 8192) / 8192))).setAttribute('NORMAL', acc('VEC3', new Float32Array(m.normal))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(m.uv)));
  if (m.uv1) pr.setAttribute('TEXCOORD_1', acc('VEC2', new Float32Array(m.uv1))); else { for (const [set, name] of [['A', '_LIGHT'], ['B', '_LAMP']]) { const L = new Uint16Array(m.pt.length * 4), B = baked[set]; for (let i = 0; i < m.pt.length; i++) { for (let k = 0; k < 3; k++) L[i * 4 + k] = enc(B[m.pt[i] * 3 + k]) * 65535; L[i * 4 + 3] = 65535; } pr.setAttribute(name, acc('VEC4', L).setNormalized(true)); } }
  pr.setIndices(acc('SCALAR', m.position.length / 3 > 65535 ? new Uint32Array(m.index) : new Uint16Array(m.index))); on.me.addPrimitive(pr);
}
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
if (Q >= 1) for (const [a, b] of [['A', 'lightmap.png'], ['B', 'lightmap-lamps.png']]) { const f = `D:/boulevard-assets/light-${Q}-${a}.png`, m = await sharp(f).metadata(); if (m.width !== LMW || m.height !== LMH) throw Error('light map size does not match'); fs.copyFileSync(f, '../model/' + b); }
await io.write((process.env.FULL || 'D:/boulevard-assets/') + 'apartment-type-u.glb', doc);
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82 }), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^NORMAL$/, quantizeNormal: 10 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'filter' }); await io.write('../model/apartment-type-u.web.glb', doc);
{ // light and planting mask for the live grass around the visitor
  const b = gardenMap.bounds, W = 119, D = 99, lawn = meshes.find(m => m.obj === 'Lawn'); for (const [set, f] of [['A', 'lawn'], ['B', 'lawn-lamps']]) { const o = Buffer.alloc(W * D * 3), hit = new Uint8Array(W * D); for (let i = 0; i < lawn.pt.length; i++) { const x = (lawn.position[i * 3] + 22) / 54 * 118, z = (lawn.position[i * 3 + 2] + 45) / 45 * 98, X = Math.round(x), Z = Math.round(z); if (Math.abs(x - X) + Math.abs(z - Z) > .02 || X < 0 || Z < 0 || X >= W || Z >= D) continue; hit[Z * W + X] = 1; for (let k = 0; k < 3; k++) o[(Z * W + X) * 3 + k] = enc(baked[set][lawn.pt[i] * 3 + k]) * 255; } log('lawn samples', hit.reduce((a, b) => a + b), 'of', W * D); await sharp(o, { raw: { width: W, height: D, channels: 3 } }).png().toFile(`../model/${f}.png`); }
  { const s = 10, w = 540, h = 450, o = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (x + .5) / s - 22, Z = (y + .5) / s - 45; for (const P of poolEdges) { let c = false, m = 9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i]; if ((bz > Z) !== (az > Z) && X < (ax - bx) * (Z - bz) / (az - bz) + bx) c = !c; const t = Math.max(0, Math.min(1, ((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); m = Math.min(m, Math.hypot(X - ax - t * (bx - ax), Z - az - t * (bz - az))); } if (c) o[y * w + x] = Math.min(255, m / 2.5 * 255); } } await sharp(o, { raw: { width: w, height: h, channels: 1 } }).png().toFile('../model/pools.png'); }
  const s = 8, w = 54 * s, d = 45 * s, o = Buffer.alloc(w * d); for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) o[y * w + x] = clash((x + .5) / s - 22, (y + .5) / s - 45, .02) || inPlaza((x + .5) / s - 22, (y + .5) / s - 45) || (y / s > 44.9 - .05) ? 0 : 255; await sharp(o, { raw: { width: w, height: d, channels: 1 } }).png().toFile('../model/lawn-mask.png');
}
function dayEyes() { const S = {}; for (const c of cl) { if (c.q[0].axis === 1 || isOut(c.room)) continue; for (let y = 0; y < c.h; y += 2) for (let x = 0; x < c.w; x += 2) { const p = texel[(c.y + y) * LMW + c.x + x]; if (p >= 0) (S[c.room] ||= []).push(baked.A[p * 3 + 1] + .12 * baked.B[p * 3 + 1]); } } const o = {}; for (const k in S) { const a = S[k].sort((p, q) => p - q), m = a[a.length * .6 | 0]; o[k] = +Math.min(3.2, Math.max(.75, Math.pow(.26 / Math.max(m, .004), .62))).toFixed(2); } log('day exposure', JSON.stringify(o)); return o; }
const door = openings.find(o => o.kind === 'entrance'); fs.writeFileSync('../model/tour.json', JSON.stringify({ v: Date.now().toString(36), day: dayEyes(), bmax: BMAX, H, map: gardenMap, glows: lights.filter(l => l.p && (l.r > .03 || l.glow)).map(l => [...l.p.map(v => +v.toFixed(2)), l.out ? 1 : 0, +(l.r).toFixed(2)]), rooms: { ...rooms, Garden: { ar: 'الجاردن', en: 'Garden', r: gardenMap.bounds, open: true } }, walls, openings, colliders, entrance: { hinge: door.hinge, r: door.r }, tris: TC, objects: objects.length }));
for (const f of fs.readdirSync('../model')) log(f, (fs.statSync('../model/' + f).size / 1e6).toFixed(1) + 'MB');
