// Shared by the offline builder and close-up renderer. Metres, nose toward -X.
export function fleet({THREE,rbox,cyl,lathe,O,subdivide}) {
const PI = Math.PI, W = PI / 2, mix = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = t => { t = cl(t); return t * t * (3 - 2 * t); };
// smooth curve through points without overshoot
const curve = K => { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return x => { if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * K[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * K[i + 1][1] + (b - a) * h * m[i + 1]; }; };
const geo = (p, ix, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); n ? g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)) : g.computeVertexNormals(); return g; };
// rows of points -> one smooth skin, split by material but sharing normals across the split
function skin(o, rows, matOf, ref) { const C = rows[0].length, p = rows.flat(2), ix = []; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < C - 1; k++) { const a = i * C + k, b = a + C; ix.push(a, b, a + 1, a + 1, b, b + 1); } let g = geo(p, ix); const N = g.attributes.normal.array; let s = 0; for (let i = 0; i < p.length; i += 3) s += N[i] * (p[i] - ref[0]) + N[i + 1] * (p[i + 1] - ref[1]) + N[i + 2] * (p[i + 2] - ref[2]); if (s < 0) { for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; g = geo(p, ix); } const by = {}; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < C - 1; k++) { const m = matOf(i, k); if (m) (by[m] ||= []).push(...ix.slice((i * (C - 1) + k) * 6, (i * (C - 1) + k) * 6 + 6)); } for (const m in by) o.add(m, geo(p, by[m], [...g.attributes.normal.array])); }
// a thin plate that follows a surface: f(u, v, off) gives a point; the edges fold back to the surface
function plate(o, m, f, nu, nv, off, from = 0) { const p = [], n = [], ix = [], P = (u, v, d) => f(u, v, d); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, a = P(u, v, off), b = P(u, v, off + .02), d = a.map((q, k) => b[k] - q), l = Math.hypot(...d) || 1; p.push(...a); n.push(...d.map(q => q / l)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } if (off - from > .003) { const ring = [], mid = P(.5, .5, off); for (let i = 0; i <= nu; i++) ring.push([i / nu, 0]); for (let j = 1; j <= nv; j++) ring.push([1, j / nv]); for (let i = nu - 1; i >= 0; i--) ring.push([i / nu, 1]); for (let j = nv - 1; j >= 0; j--) ring.push([0, j / nv]); const s = p.length / 3; for (const [u, v] of ring) { const a = P(u, v, off), b = P(u, v, from), d = a.map((q, k) => q - mid[k]), l = Math.hypot(...d) || 1; p.push(...a, ...b); for (let k = 0; k < 2; k++) n.push(...d.map(q => q / l)); } for (let i = 0; i < ring.length - 1; i++) { const a = s + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], e = [0, 1, 2].map(k => p[b + k] - p[a + k]), h = [0, 1, 2].map(k => p[c + k] - p[a + k]), x = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; if (x[0] * (n[a] + n[b] + n[c]) + x[1] * (n[a + 1] + n[b + 1] + n[c + 1]) + x[2] * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; } o.add(m, geo(p, ix, n)); }

// L length, W width, H height, ax axles, r wheel radius, g sill height; shoulder and roof are [x, y] from the nose
const CARS = {
  grand: { L: 5.05, W: 2.04, H: 1.87, ax: [.93, 3.93], r: .405, g: .30, belt: [[0, .92], [.05, 1.03], [.2, 1.10], [1.2, 1.17], [3.4, 1.19], [4.75, 1.17], [4.98, 1.12], [5.05, 1.02]], crown: .07, plan: [[0, .93], [.12, .97], [.6, 1], [4.4, 1], [4.93, .96], [5.05, .93]], roof: [[1.50, 1.18], [1.76, 1.42], [2.08, 1.71], [2.38, 1.835], [2.9, 1.87], [3.9, 1.845], [4.62, 1.80], [4.82, 1.58], [4.95, 1.20]], top: [2.25, 4.6], tum: .20, bow: [.24, .16], black: true, dlo: [[1.95, 2.42], [4.70, 4.56]], doors: [1.62, 2.72, 3.72], posts: [2.75, 3.78], face: 'slim', arch: 'cBlack', wheel: 'ten' },
  seven: { L: 5.18, W: 2.0, H: 1.83, ax: [.90, 4.01], r: .40, g: .26, belt: [[0, .86], [.04, .98], [.2, 1.06], [1.3, 1.14], [3.4, 1.16], [4.8, 1.15], [5.1, 1.08], [5.18, .96]], crown: .08, plan: [[0, .90], [.15, .96], [.7, 1], [4.4, 1], [5.05, .95], [5.18, .91]], roof: [[1.45, 1.15], [1.8, 1.40], [2.2, 1.66], [2.6, 1.80], [3.0, 1.83], [4.0, 1.81], [4.68, 1.74], [4.9, 1.50], [5.05, 1.17]], top: [2.35, 4.66], tum: .24, bow: [.30, .20], dlo: [[2.0, 2.5], [4.82, 4.6]], doors: [1.68, 2.80, 3.86], posts: [2.84, 3.9], face: 'kidney', arch: 'cBlack', wheel: 'twin', chrome: true },
  limo: { L: 5.39, W: 1.95, H: 1.54, ax: [.90, 4.115], r: .385, g: .19, belt: [[0, .78], [.04, .90], [.2, .97], [1.5, 1.05], [3.6, 1.08], [4.8, 1.09], [5.3, 1.06], [5.39, .92]], crown: .055, plan: [[0, .90], [.15, .955], [.7, 1], [4.5, 1], [5.2, .955], [5.39, .90]], roof: [[1.62, 1.06], [2.0, 1.24], [2.5, 1.44], [2.95, 1.53], [3.35, 1.54], [3.9, 1.50], [4.4, 1.35], [4.78, 1.14], [4.92, 1.06]], top: [2.66, 3.92], tum: .36, bow: [.28, .20], dlo: [[2.12, 2.74], [4.42, 4.06]], doors: [1.86, 2.98, 4.02], posts: [3.02, 4.0], face: 'kidney', wheel: 'twin', chrome: true, boot: 1.13 },
  royal: { L: 5.29, W: 1.95, H: 1.50, ax: [.87, 4.086], r: .378, g: .18, belt: [[0, .70], [.05, .84], [.25, .93], [1.6, 1.02], [3.6, 1.04], [4.7, 1.03], [5.18, .98], [5.29, .82]], crown: .07, plan: [[0, .84], [.18, .93], [.8, 1], [4.4, 1], [5.1, .94], [5.29, .86]], roof: [[1.60, 1.02], [2.0, 1.22], [2.5, 1.42], [2.95, 1.495], [3.3, 1.50], [3.9, 1.44], [4.4, 1.27], [4.8, 1.08], [4.92, 1.02]], top: [2.66, 3.86], tum: .38, bow: [.36, .28], dlo: [[2.12, 2.74], [4.46, 3.98]], doors: [1.84, 2.96, 3.98], posts: [3.0, 3.98], face: 'classic', wheel: 'multi', chrome: true },
  box: { L: 4.87, W: 1.93, H: 1.96, ax: [.89, 3.78], r: .405, g: .36, belt: [[0, 1.02], [.03, 1.08], [.15, 1.11], [1.3, 1.14], [4.5, 1.14], [4.58, 1.13], [4.6, 1.10]], crown: .025, plan: [[0, .955], [.05, .975], [.4, .98], [4.4, .98], [4.6, .97]], roof: [[1.58, 1.13], [1.72, 1.42], [1.94, 1.84], [2.05, 1.93], [2.3, 1.955], [3.4, 1.96], [4.4, 1.94], [4.5, 1.88], [4.57, 1.13]], top: [2.0, 4.44], tum: .10, bow: [.05, .03], dlo: [[1.86, 2.10], [4.42, 4.40]], doors: [1.66, 2.62, 3.46], posts: [2.64, 3.46], face: 'box', arch: 'cPiano', flat: true, wheel: 'multi', end: 4.6 },
  coupe: { L: 4.47, W: 1.94, H: 1.31, ax: [.88, 3.50], r: .365, g: .15, belt: [[0, .58], [.06, .70], [.3, .79], [.9, .90], [1.8, .92], [2.9, .95], [3.5, .99], [4.2, .95], [4.38, .88], [4.47, .76]], crown: .075, plan: [[0, .82], [.2, .93], [.85, 1], [2.2, .95], [3.5, 1.0], [4.25, .93], [4.47, .84]], roof: [[1.55, .95], [1.95, 1.12], [2.35, 1.27], [2.65, 1.31], [2.95, 1.29], [3.4, 1.17], [3.85, 1.02], [4.1, .95]], top: [2.45, 2.98], tum: .42, bow: [.40, .26], dlo: [[1.98, 2.55], [3.56, 3.02]], doors: [1.66, 2.96], posts: [], face: 'sport', wheel: 'five', haunch: .035 },
};

function car(kind, lod = 0) {
  const c = CARS[kind], o = O('car_' + kind + '_' + lod), hi = !lod, far = lod > 1, E = c.end || c.L, X0 = -c.L / 2, hw = c.W / 2, Ra = c.r + (c.arch ? .055 : .04), bc = curve(c.belt), pl = curve(c.plan), rf = curve(c.roof), rx0 = c.roof[0][0], rx1 = c.roof.at(-1)[0];
  const prof = curve(c.flat ? [[0, .985], [.1, 1], [.85, 1], [.95, .99], [1, .965]] : [[0, .945], [.18, .975], [.45, .998], [.62, 1], [.82, .985], [.94, .962], [1, .925]]);
  const half = (x, y) => { const b = bc(x), u = cl((y - c.g) / (b - c.g)); let w = hw * pl(x) * prof(u); if (!c.flat) for (const a of c.ax) w += (c.haunch || .018) * Math.exp(-(((x - a) / .42) ** 2)) * ss((1.02 - u) * 4); if(hi && !c.flat) w += ss((y-c.g)*6) * (.012*Math.exp(-(((u-.85)/.06)**2))-.016*Math.exp(-(((u-.39)/.18)**2))) * ss(x/.5)*ss((E-x)/.5); return w; };
  // the nose and tail sweep back towards the corners
  const deform = (x, z) => { const q = Math.abs(z / hw) ** 2.4; return X0 + x + c.bow[0] * q * ss(1 - x / (c.ax[0] - Ra)) - c.bow[1] * q * ss(1 - (E - x) / (E - c.ax[1] - Ra)); };
  const lo = x => { let y = c.g + (c.flat ? 0 : .10 * ss((.55 - x) / .5) + .13 * ss((x - E + .55) / .5)); for (const a of c.ax) { const d = Math.abs(x - a); if (d < Ra) y = Math.max(y, c.r + Math.sqrt(Ra * Ra - d * d)); } return y; };
  const xs = []; { const st = hi ? .055 : far ? .9 : .42; for (let i = 0; i <= Math.round(E / st); i++) { const x = E * i / Math.round(E / st); if (!c.ax.some(a => Math.abs(x - a) < Ra + .012)) xs.push(x); } for (const k of [.04, .09, .16]) if (hi) xs.push(k, E - k); else if (k === .09 && !far) xs.push(k, E - k); for (const a of c.ax) { const n = hi ? 28 : far ? 4 : 6; xs.push(a - Ra - .001, a + Ra + .001); for (let i = 0; i <= n; i++) xs.push(a - Math.cos(i / n * PI) * (Ra - 1e-4)); } xs.sort((a, b) => a - b); }
  const T = hi ? [0,.05,.12,.20,.26,.34,.42,.51,.58,.65,.72,.78,.82,.85,.89,.94,.975,1] : [0, .4, .75, 1], TOPS = hi ? [.967,.92,.86,.78,.7,.56,.45,.3,.2,0] : [.6, 0];
  const section = x => { const l = lo(x), b = bc(x), w1 = half(x, b), cr = c.crown * ss(x / .5) * ss((E - x) / .35) * (c.boot && x > 4.6 ? .5 : 1), h = [...T.map(t => { const y = mix(l, b, t); return [y, half(x, y)]; }), ...TOPS.map(t => [b + cr * (1 - t ** 2.2), w1 * t])]; return [...h, ...h.slice(0, -1).reverse().map(q => [q[0], -q[1]])]; };
  const pt = (x, y, z) => [deform(x, z), y, z], mid = [0, .75, 0];
  skin(o, xs.map(x => section(x).map(([y, z]) => pt(x, y, z))), () => 'cPaint', mid);
  // nose and tail faces
  const face = (x, dir) => { const S = section(x), K = T.length + 1, M = hi ? 12 : far ? 2 : 4, rows = []; for (let k = 0; k < K; k++) { const [y, z] = S[k], r = []; for (let j = -M; j <= M; j++) r.push(pt(x, y, z * j / M)); rows.push(r); } skin(o, rows, () => 'cPaint', [-dir * 9, .7, 0]); }; face(0, -1); face(E, 1);
  o.add('cBlack', new THREE.BoxGeometry(E - 1.0, .16, c.W * .84), X0 + E / 2, c.g + .09, 0);
  // surfaces to dress: nose, tail and flanks
  const nose = (y, z, d) => pt(-d, y, z), tail = (y, z, d) => pt(E + d, y, z), flank = s => (x, y, d) => pt(x, y, s * (half(x, y) + d));
  // plate between four corners [a, b] (bottom left, bottom right, top right, top left)
  const quad = (S, m, Q, off, nu = 6, nv = 3, from = 0) => plate(o, m, (u, v, d) => { const a = [0, 1].map(k => mix(mix(Q[0][k], Q[1][k], u), mix(Q[3][k], Q[2][k], u), v)); return S(a[1], a[0], d); }, lod ? Math.min(nu, 8) : nu, lod ? 1 : nv, off + (lod ? .016 : 0), from);
  const both = f => { f(1); f(-1); }, zq = (s, Q) => Q.map(([z, y]) => [z * s, y]);
  const frame = (S, m, Q, w, off) => { const C = [0, 1].map(k => Q.reduce((a, q) => a + q[k] / 4, 0)), I = Q.map(q => { const dx = C[0] - q[0], dy = C[1] - q[1]; return [q[0] + Math.sign(dx) * w, q[1] + Math.sign(dy) * w]; }); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(S, m, [Q[i], Q[j], I[j], I[i]], off, 6, 1); } };
  const nw = hw * pl(0), tw = hw * pl(E), bn = bc(0), bt = bc(E);
  // ---- greenhouse
  const wb = x => half(x, bc(x)) * (c.flat ? .985 : .965), ys = x => bc(x) - .015, zg = (x, y) => { const d = Math.max(0, y - bc(x)); return wb(x) - c.tum * d - (c.flat ? 0 : .14) * d * d; }, gx = (x, z) => { const q = (z / hw) ** 2; return X0 + x + (c.flat ? .03 : .20) * q * ss(1 - (x - rx0) / 1.1) - (c.flat ? .02 : .14) * q * ss(1 - (rx1 - x) / .9); }, rr = x => Math.min(c.flat ? .05 : .085, Math.max(0, (rf(x) - ys(x)) * .4));
  { const n = hi ? 52 : far ? 7 : 11, gxs = Array.from({ length: n + 1 }, (_, i) => rx0 + (rx1 - rx0) * i / n), row = x => { const R = Math.max(rf(x), ys(x) + .002), q = rr(x), e = R - q, a = zg(x, e), h = []; const ns = hi ? 4 : 1; for (let i = 0; i <= ns; i++) { const y = mix(ys(x), e, i / ns); h.push([y, zg(x, y)]); } for (const t of hi ? [.5, 1] : [1]) h.push([e + q * Math.sin(t * W) * .8, a - q * 1.25 * (1 - Math.cos(t * W))]); const zt = h.at(-1)[1], yt = h.at(-1)[0]; for (const t of hi ? [.75, .4, 0] : [0]) h.push([yt + (R + .02 * Math.min(1, q * 12) - yt) * (1 - t * t), zt * t]); return [...h, ...h.slice(0, -1).reverse().map(v => [v[0], -v[1]])].map(([y, z]) => [gx(x, z), y, z]); }, rows = gxs.map(row), C = rows[0].length - 1, ns = hi ? 4 : 1, nc = hi ? 2 : 1, up = c.black ? 'cPiano' : 'cPaint';
    skin(o, rows, (i, k) => { const q = Math.min(k, C - 1 - k), x = (gxs[i] + gxs[i + 1]) / 2; return q < ns ? up : q < ns + nc ? up : x < c.top[0] || x > c.top[1] ? 'cCarGlass' : x < c.top[0] + .12 ? up : 'cPiano'; }, mid); }
  // side windows: a gloss black surround, panes and a bright line
  const [[f0, f1], [b0, b1]] = c.dlo, ytop = x => rf(x) - rr(x) - .012, side = s => (x, y, d) => { const z = zg(x, y) + d; return [gx(x, z), y, s * z]; }, win = (s, m, a, b, m0, m1, off) => plate(o, m, (u, v, d) => { const x = mix(mix(a[0], b[0], u), mix(a[1], b[1], u), v), y0 = bc(x) + m0, y1 = Math.max(y0 + .004, ytop(x) - m1); return side(s)(x, mix(y0, y1, v), d); }, hi ? 10 : 3, hi ? 5 : 1, off, 0);
  both(s => { win(s, far ? 'cCarGlass' : 'cPiano', [f0, f1], [b0, b1], .006, 0, .005); if (far) return; const cuts = [[f0, f1], ...c.posts.map(x => [x, x - .02]), [b0, b1]]; for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], g = .032; win(s, 'cCarGlass', [a[0] + (i ? g : .09), a[1] + (i ? g : .05)], [b[0] - (i < cuts.length - 2 ? g : .09), b[1] - (i < cuts.length - 2 ? g : .05)], .026, .02, .009); } if (hi && c.chrome) plate(o, 'cChrome', (u, v, d) => { const x = mix(f0 - .02, b0 + .02, u); return side(s)(x, bc(x) + .004 + v * .014, d); }, 14, 1, .012); });
  if (hi) for (const [a, b, m] of [[c.top[0] + .22, c.top[1] - .1, 'cCarGlass']]) if (!c.flat && b - a > .3) plate(o, m, (u, v, d) => { const x = mix(a, b, u), z = mix(-1, 1, v) * (zg(x, rf(x)) - .2); return [gx(x, z), rf(x) + .02 * (1 - (z / .8) ** 2) + d, z]; }, 8, 6, .004);
  if (!far) {
  // ---- flanks
  both(s => { const F = flank(s), mid0 = c.ax[0] + Ra + .02, mid1 = c.ax[1] - Ra - .02; quad((y, x, d) => F(x, y, d), 'cBlack', [[mid0, c.g + .004], [mid1, c.g + .004], [mid1, c.g + (c.arch ? .14 : .075)], [mid0, c.g + (c.arch ? .14 : .075)]], .010, 8, 1);
    if (c.arch) for (const a of c.ax) plate(o, c.arch, (u, v, d) => { const t = mix(.02, PI - .02, u), R = Ra - .004 + v * .06; return F(a - Math.cos(t) * R, c.r + Math.sin(t) * R, d); }, hi ? 22 : 8, 1, .012);
    if (!hi) return; if (c.chrome) quad((y, x, d) => F(x, y, d), 'cChrome', [[mid0, c.g + .15], [mid1, c.g + .17], [mid1, c.g + .185], [mid0, c.g + .165]], .012, 8, 1);
    for (const x of c.doors) plate(o, 'cGap', (u, v, d) => F(x + (v - .5) * .009, mix(c.g + .13, bc(x) - .006, u), d), 10, 1, .0012); plate(o, 'cGap', (u, v, d) => F(mix(c.doors[0], c.doors.at(-1), u), c.g + .13 + v * .008, d), 10, 1, .0012);
    for (let i = 1; i < Math.max(2, c.doors.length); i++) { const x = c.doors[i], y = bc(x) - (c.flat ? .16 : .15); quad((q, e, d) => F(e, q, d), c.chrome ? 'cChrome' : 'cPaint', [[x - .30, y], [x - .08, y + .003], [x - .08, y + .028], [x - .30, y + .025]], .016, 4, 1); }
    const mx = f0 - .02, mz = zg(mx, bc(mx)) + .15; { const g = subdivide(new THREE.BoxGeometry(.15, .17, .25, 2, 2, 2)); o.add('cPaint', g, X0 + mx, bc(mx) + .15, s * mz); o.add('cPiano', rbox(.05, .035, .2, .012, .2), X0 + mx + .02, bc(mx) + .05, s * (mz - .09)); }
    if (c.face === 'slim' || c.face === 'seven') quad((y, x, d) => F(x, y, d), 'cPiano', [[c.ax[0] + .56, .74], [c.ax[0] + .62, .74], [c.ax[0] + .66, 1.02], [c.ax[0] + .60, 1.02]], .008, 1, 4);
    if (c.flat) quad((y, x, d) => F(x, y, d), 'cBlack', [[mid0, .74], [mid1, .74], [mid1, .80], [mid0, .80]], .022, 8, 1); });
  }
  // Sculpted sills, window brightwork and layered mirrors.
  if (hi) both(s => {
    const F=flank(s), a=c.ax[0]+Ra+.03, b=c.ax[1]-Ra-.03;
    plate(o,'cSatin',(u,v,d)=>F(mix(a,b,u),c.g+.034+v*.022+.012*Math.sin(PI*u),d),16,1,.019,.009);
    plate(o,'cSatin',(u,v,d)=>{
      const x=mix(f0,b0,u);
      return side(s)(x,bc(x)+.006+v*.013,d);
    },30,1,.014,.006);
    for(const x of c.doors.slice(1)){
      const y=bc(x)-.15;
      plate(o,'cGap',(u,v,d)=>F(x-.305+u*.232,y-.005+v*.038,d),6,1,.019,.015);
      plate(o,'cSatin',(u,v,d)=>F(x-.295+u*.212,y+.001+v*.025,d+.006*Math.sin(PI*u)),6,1,.022,.019);
    }
    const mx=f0-.02, mz=zg(mx,bc(mx))+.15, my=bc(mx)+.15;
    o.add('cPiano',rbox(.151,.047,.245,.022),X0+mx,my-.047,s*mz);
    o.add('cSatin',rbox(.019,.103,.19,.009),X0+mx+.068,my+.006,s*mz);
    o.add('cDrl',rbox(.025,.009,.161,.004),X0+mx-.067,my-.021,s*(mz+.021));
    // Hood seams follow the crown, tapering toward the grille.
    plate(o,'cGap',(u,v,d)=>{
      const x=mix(.095,rx0-.025,u), w=half(x,bc(x)), t=.77+.09*u+.006*v;
      return pt(x,bc(x)+c.crown*ss(x/.5)*(1-t**2.2)+d,s*t*w);
    },26,1,.002);
    if(!c.flat){
      const h=lo(E);
      quad(tail,'cPiano',zq(s,[[tw*.44,h+.062],[tw*.618,h+.062],[tw*.605,h+.102],[tw*.45,h+.102]]),.030,4,1,.025);
      quad(tail,'cTailRed',zq(s,[[tw*.73,h+.19],[tw*.9,h+.21],[tw*.9,h+.228],[tw*.73,h+.207]]),.014,4,1);
    }
  });
  // ---- wheel wells and wheels
  for (const a of c.ax) both(s => { const z1 = half(a, c.r + Ra) - .004, z0 = z1 - .36, p = [], n = [], ix = [], m = hi ? 16 : far ? 4 : 6; for (let i = 0; i <= m; i++) { const t = i / m * PI, C = -Math.cos(t), S = Math.sin(t); for (const z of [z0, z1]) { p.push(X0 + a + C * Ra, c.r + S * Ra, s * z); n.push(-C, -S, 0); } } for (let i = 0; i < m; i++) { const q = i * 2; s > 0 ? ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3) : ix.push(q, q + 2, q + 1, q + 2, q + 3, q + 1); } o.add('cBlack', geo(p, ix, n)); o.add('cBlack', cyl(Ra, Ra, .02, hi ? 20 : 8), X0 + a, c.r, s * z0, { rx: W }); if(hi) o.add('cBlack',cyl(Ra+.008,Ra+.008,.025,36),X0+a,c.r,s*(z0+.02),{rx:W}); wheel(o, c, X0 + a, s * (half(a, c.r * 1.7) - .150), s, lod); });
  if (far) { for (const s of [-1, 1]) { quad(nose, 'cHead', zq(s, [[nw * .62, bn - .16], [nw * .94, bn - .15], [nw * .94, bn - .08], [nw * .62, bn - .08]]), .01, 1, 1); quad(tail, 'cTailRed', zq(s, [[tw * .6, bt - .2], [tw * .95, bt - .2], [tw * .95, bt - .1], [tw * .6, bt - .1]]), .01, 1, 1); } quad(nose, 'cPiano', [[-nw * .5, bn - .36], [nw * .5, bn - .36], [nw * .5, bn - .06], [-nw * .5, bn - .06]], .008, 2, 1); return o; }
  DRESS[c.face]({ c, o, hi, E, nose, tail, quad, frame, both, zq, nw, tw, bn, bt, X0, plate });
  { const y = c.face === 'sport' ? .30 : c.g + .20, P = (S, yy) => { quad(S, 'cSign', [[-.24, yy], [.24, yy], [.24, yy + .105], [-.24, yy + .105]], .018, 2, 1); if (o.displayPlate) return; quad(S, 'cPlate', [[-.232, yy + .072], [.232, yy + .072], [.232, yy + .100], [-.232, yy + .100]], .022, 2, 1); if (hi) for (const [a, w] of [[-.19, .022], [-.15, .030], [-.10, .020], [.03, .026], [.075, .034], [.13, .022], [.17, .028]]) quad(S, 'cGap', [[a, yy + .016], [a + w, yy + .016], [a + w, yy + .058], [a, yy + .058]], .0215, 1, 1); }; P(nose, y); P(tail, c.flat ? .70 : c.g + (c.arch ? .62 : .42)); }
  if (hi) quad(tail, 'cBlack', [[-tw * .7, lo(E) + .01], [tw * .7, lo(E) + .01], [tw * .62, lo(E) + .15], [-tw * .62, lo(E) + .15]], .012, 8, 2);
  if (hi && !c.flat) both(s => quad(tail, 'cChrome', zq(s, [[tw * .42, lo(E) + .05], [tw * .64, lo(E) + .05], [tw * .62, lo(E) + .115], [tw * .43, lo(E) + .115]]), .026, 2, 1));
  return o;
}
const DRESS = {
  slim({ o, frame, hi, nose, tail, quad, both, zq, nw, tw, bn, bt }) { const y = bn - .165; quad(nose, 'cPiano', [[-nw * .96, y], [nw * .96, y], [nw * .97, y + .125], [-nw * .97, y + .125]], .008, 14, 2); if (hi) for (let i = 0; i < 3; i++) quad(nose, 'cSatin', [[-nw * .56, y + .028 + i * .032], [nw * .56, y + .028 + i * .032], [nw * .56, y + .036 + i * .032], [-nw * .56, y + .036 + i * .032]], .016, 10, 1);
    both(s => { quad(nose, 'cHead', zq(s, [[nw * .63, y + .030], [nw * .95, y + .038], [nw * .95, y + .092], [nw * .63, y + .092]]), .013, 4, 1); if (hi) quad(nose, 'cDrl', zq(s, [[nw * .61, y + .100], [nw * .955, y + .104], [nw * .955, y + .118], [nw * .61, y + .114]]), .016, 5, 1); });
    quad(nose, 'cPiano', [[-nw * .82, .47], [nw * .82, .47], [nw * .72, .63], [-nw * .72, .63]], .010, 12, 2); if (hi) { quad(nose, 'cSatin', [[-nw * .60, .43], [nw * .60, .43], [nw * .62, .465], [-nw * .62, .465]], .016, 10, 1); quad(nose, 'cGap', [[-nw * .7, bn - .02], [nw * .7, bn - .02], [nw * .7, bn - .012], [-nw * .7, bn - .012]], .002, 10, 1); }
    if(hi) {
      const surround=[[-nw*.58,y-.067],[nw*.58,y-.067],[nw*.61,y+.127],[-nw*.61,y+.127]];
      quad(nose,'cPiano',surround,.020,24,4);
      frame(nose,'cSatin',surround,.013,.027);
      for(let i=-10;i<=10;i++){
        const z=i*.048;
        quad(nose,'cRimDark',[[z-.006,y-.05],[z+.006,y-.05],[z+.006,y+.11],[z-.006,y+.11]],.033,1,1,.02);
      }
      for(let i=0;i<3;i++){
        const h=y-.025+i*.051;
        quad(nose,'cSatin',[[-nw*.56,h],[nw*.56,h],[nw*.56,h+.009],[-nw*.56,h+.009]],.035,18,1,.02);
      }
      both(s=>{
        const vent=zq(s,[[.795,.502],[.861,.526],[.842,.692],[.715,.668]]);
        quad(nose,'cPiano',vent,.019,6,2);
        frame(nose,'cRimDark',vent,.012,.025);
        for(let j=0;j<3;j++){
          const h=.545+j*.043, left=.796-j*.019;
          quad(nose,'cSatin',zq(s,[[left,h],[.834,h+.009],[.834,h+.015],[left,h+.006]]),.03,4,1,.02);
        }
        for(const z of [.672,.777]){
          const pos=nose(y+.064,s*z,.021);
          o.add('cPiano',cyl(.036,.036,.016,16),...pos,{rz:W});
          o.add('cChrome',new THREE.TorusGeometry(.027,.004,5,16),pos[0]-.01,pos[1],pos[2],{ry:W});
          o.add('cHead',cyl(.021,.021,.012,16),pos[0]-.012,pos[1],pos[2],{rz:W});
        }
        quad(nose,'cDrl',zq(s,[[.864,y+.025],[.878,y+.025],[.884,y+.111],[.868,y+.111]]),.022,2,2);
      });
      quad(nose,'cPiano',[[-.78,.414],[.78,.414],[.74,.45],[-.74,.45]],.029,24,1);
    }
    quad(tail, 'cPiano', [[-tw * .97, .86], [tw * .97, .86], [tw * .97, .985], [-tw * .97, .985]], .008, 14, 2); both(s => quad(tail, 'cTailRed', zq(s, [[tw * .80, .80], [tw * .95, .80], [tw * .95, .99], [tw * .80, .99]]), .014, 2, 3)); },
  kidney({ c, hi, nose, tail, quad, frame, both, zq, nw, tw, bn }) { const suv = c.arch, h = suv ? .40 : .36, y = bn - .02 - h, w = suv ? .33 : .31; both(s => { const Q = zq(s, [[.045, y + .02], [w, y + .05], [w + .035, y + h - .05], [.03, y + h]]); quad(nose, 'cPiano', Q, .012, 4, 3); frame(nose, 'cChrome', Q, .020, .026); if (hi) for (let i = 1; i < 8; i++) { const z = mix(.045, w, i / 8), z2 = mix(.035, w + .03, i / 8); quad(nose, 'cSatin', zq(s, [[z, y + .04], [z + .011, y + .04], [z2 + .011, y + h - .03], [z2, y + h - .03]]), .021, 1, 3); }
      quad(nose, 'cPiano', zq(s, [[w + .08, y + h * .42], [nw * .95, y + h * .46], [nw * .94, y + h * .66], [w + .10, y + h * .64]]), .010, 5, 1); quad(nose, 'cHead', zq(s, [[w + .13, y + h * .46], [nw * .80, y + h * .49], [nw * .80, y + h * .61], [w + .14, y + h * .60]]), .014, 3, 1); quad(nose, 'cDrl', zq(s, [[w + .10, y + h * .80], [nw * .95, y + h * .78], [nw * .95, y + h * .84], [w + .11, y + h * .87]]), .013, 5, 1);
      quad(nose, 'cPiano', zq(s, [[nw * .55, c.g + .13], [nw * .90, c.g + .15], [nw * .88, c.g + .34], [nw * .62, c.g + .28]]), .010, 4, 2); quad(tail, 'cTailRed', zq(s, [[tw * .36, .845], [tw * .96, .845], [tw * .96, .915], [tw * .36, .885]]), .014, 6, 1); });
    quad(nose, 'cPiano', [[-nw * .5, c.g + .12], [nw * .5, c.g + .12], [nw * .42, c.g + .20], [-nw * .42, c.g + .20]], .010, 8, 1); if (hi) quad(tail, 'cChrome', [[-tw * .34, .862], [tw * .34, .862], [tw * .34, .876], [-tw * .34, .876]], .012, 8, 1); },
  classic({ c, hi, nose, tail, quad, frame, both, zq, nw, tw, bn }) { const y = bn - .30, Q = [[-.40, y], [.40, y], [.47, y + .27], [-.47, y + .27]]; quad(nose, 'cPiano', Q, .010, 10, 3); frame(nose, 'cChrome', Q, .022, .026); if (hi) for (let i = 1; i < 5; i++) { const v = i / 5, w = mix(.40, .47, v) - .02, yy = y + .27 * v; quad(nose, 'cChrome', [[-w, yy - .008], [w, yy - .008], [w, yy + .008], [-w, yy + .008]], .021, 10, 1); }
    both(s => { quad(nose, 'cPiano', zq(s, [[nw * .66, y + .13], [nw * .99, y + .17], [nw * .985, y + .275], [nw * .64, y + .245]]), .008, 5, 2); quad(nose, 'cHead', zq(s, [[nw * .70, y + .15], [nw * .95, y + .18], [nw * .94, y + .235], [nw * .69, y + .215]]), .013, 4, 1); if (hi) quad(nose, 'cDrl', zq(s, [[nw * .65, y + .232], [nw * .97, y + .260], [nw * .97, y + .272], [nw * .645, y + .245]]), .015, 5, 1);
      quad(nose, 'cPiano', zq(s, [[nw * .56, c.g + .12], [nw * .95, c.g + .14], [nw * .90, c.g + .25], [nw * .62, c.g + .21]]), .010, 4, 1); quad(tail, 'cTailRed', zq(s, [[tw * .50, .74], [tw * .97, .76], [tw * .96, .85], [tw * .50, .81]]), .014, 6, 1); });
    quad(nose, 'cChrome', [[-nw * .85, c.g + .115], [nw * .85, c.g + .115], [nw * .85, c.g + .130], [-nw * .85, c.g + .130]], .014, 12, 1); quad(tail, 'cChrome', [[-tw * .5, .806], [tw * .5, .806], [tw * .5, .820], [-tw * .5, .820]], .012, 8, 1); },
  box({ c, o, hi, nose, tail, quad, frame, both, zq, nw, tw, bn, X0, E }) { const y = .74, Q = [[-.50, y], [.50, y], [.52, y + .27], [-.52, y + .27]]; quad(nose, 'cPiano', Q, .012, 4, 1); frame(nose, 'cChrome', Q, .020, .026); if (hi) for (let i = 0; i < 9; i++) { const z = -.44 + i * .11; quad(nose, 'cSatin', [[z - .010, y + .02], [z + .010, y + .02], [z + .010, y + .25], [z - .010, y + .25]], .022, 1, 1); }
    both(s => { const z = s * .71; o.add('cPiano', cyl(.125, .125, .03, hi ? 24 : 10), X0 - .004, .895, z, { rz: W }).add('cHead', cyl(.095, .095, .02, hi ? 24 : 10), X0 - .016, .895, z, { rz: W }); if (hi) o.add('cDrl', new THREE.TorusGeometry(.107, .009, 6, 26), X0 - .021, .895, z, { ry: W }).add('cAmber', rbox(.2, .055, .11, .02, .2), X0 + .22, bn + .085, s * (nw - .12)); quad(tail, 'cTailRed', zq(s, [[tw * .74, .58], [tw * .97, .58], [tw * .97, .69], [tw * .74, .69]]), .02, 2, 1); });
    o.add('cPaint', rbox(.16, .22, c.W * .97, .03, .3), X0 - .06, .50, 0).add('cBlack', rbox(.10, .10, c.W * .55, .02, .3), X0 - .10, .56, 0).add('cPaint', rbox(.16, .18, c.W * .97, .03, .3), X0 + E + .05, .50, 0);
    const wx = X0 + E + .13; o.add('cPaint', cyl(.375, .375, .19, hi ? 30 : 12), wx, 1.10, .06, { rz: W }).add('cChrome', cyl(.378, .378, .03, hi ? 30 : 12), wx + .08, 1.10, .06, { rz: W }); if (hi) o.add('cPaint', cyl(.36, .36, .012, 30), wx + .10, 1.10, .06, { rz: W }); },
  sport({ c, hi, nose, tail, quad, frame, both, zq, nw, tw, bn }) { const y = .27, Q = [[-.42, y], [.42, y], [.47, y + .22], [-.47, y + .22]]; quad(nose, 'cPiano', Q, .010, 10, 3); frame(nose, 'cSatin', Q, .014, .018); if (hi) for (let i = 1; i < 5; i++) quad(nose, 'cGap', [[-.42, y + i * .044], [.42, y + i * .044], [.42, y + i * .044 + .01], [-.42, y + i * .044 + .01]], .015, 8, 1);
    both(s => { quad(nose, 'cPiano', zq(s, [[nw * .68, .40], [nw * .97, .44], [nw * .98, .56], [nw * .72, .52]]), .008, 4, 2); quad(nose, 'cHead', zq(s, [[nw * .75, .43], [nw * .94, .46], [nw * .94, .51], [nw * .76, .49]]), .013, 3, 1); if (hi) quad(nose, 'cDrl', zq(s, [[nw * .70, .515], [nw * .98, .553], [nw * .98, .566], [nw * .70, .528]]), .015, 4, 1); quad(nose, 'cPiano', zq(s, [[nw * .66, .20], [nw * .97, .24], [nw * .95, .35], [nw * .74, .33]]), .010, 3, 2); quad(tail, 'cTailRed', zq(s, [[tw * .42, .66], [tw * .97, .66], [tw * .97, .72], [tw * .42, .70]]), .014, 6, 1); }); },
};
const taper = (l, w0, w1, d0, d1) => { const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) + .5; p.setXYZ(i, t * l, p.getY(i) * mix(w0, w1, t), p.getZ(i) * mix(d0, d1, t) - .018 * (1 - t) * 1.4); } g.computeVertexNormals(); return g; };
function wheel(o, c, x, z, s, lod) { const r = c.r, q = r * .755, ry = s > 0 ? 0 : PI, add = (m, g, dx = 0, dy = 0, dz = 0, e = {}) => { const G = g.clone(); G.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(e.rx || 0, 0, e.rz || 0, 'ZYX'))); G.translate(dx, dy, dz); o.add(m, G, x, r, z, { ry }); };
  if (lod > 1) { add('cTyre', cyl(r, r, .27, 9), 0, 0, 0, { rx: W }); add('cRim', cyl(q * .8, q * .8, .275, 7), 0, 0, 0, { rx: W }); return; } if (lod) { add('cTyre', cyl(r, r, .27, 14), 0, 0, 0, { rx: W }); add('cRimDark', cyl(q, q, .275, 12), 0, 0, 0, { rx: W }); for (let k = 0; k < 5; k++) add('cRim', new THREE.PlaneGeometry(q * .9, .06).translate(q * .5, 0, .141), 0, 0, 0, { rz: k * PI * .4 }); return; }
  
  // Turned rim, five lug nuts, and moulded sidewall bands.
  for(const rad of [r*.818,r*.925])
    add('cTyre',new THREE.TorusGeometry(rad,.0035,4,48),0,0,.139);
  add('cChrome',new THREE.TorusGeometry(q-.009,.005,5,48),0,0,.133);
  for(let i=0;i<5;i++){
    const a=i*PI*.4;
    add('cSatin',cyl(.009,.008,.012,6),Math.cos(a)*.051,Math.sin(a)*.051,.111,{rx:W});
  }
  const L = P => lathe(P, 52); add('cTyre', L([[q, -.125], [r - .035, -.142], [r - .008, -.122], [r, -.09], [r, .09], [r - .008, .122], [r - .035, .142], [q + .004, .128]]), 0, 0, 0, { rx: W }); add('cRim', L([[q + .006, .129], [q - .004, .134], [q - .018, .126], [q - .022, .09], [q - .03, -.12]]), 0, 0, 0, { rx: W }); add('cBlack', cyl(q - .02, q - .02, .01, 24), 0, 0, -.05, { rx: W }); add('cSteel', cyl(r * .47, r * .47, .024, 28), 0, 0, -.015, { rx: W }); add('cCaliper', rbox(.085, .19, .07, .02, .2), r * .42, .02, .0); add('cRim', cyl(r * .16, r * .19, .04, 20), 0, 0, .085, { rx: W }); add('cRimDark', cyl(r * .10, r * .10, .012, 18), 0, 0, .110, { rx: W });
  const spoke = (a, w0, w1, m = 'cRim', len = q - .02, d = .034) => add(m, taper(len - r * .1, w0, w1, d + .012, d), Math.cos(a) * r * .1, Math.sin(a) * r * .1, .098, { rz: a });
  if (c.wheel === 'five' || c.wheel === 'ten') for (let k = 0; k < 5; k++) { const a = k * PI * .4 + W; spoke(a - .13, .036, .030); spoke(a + .13, .036, .030); spoke(a, .05, .012, 'cRimDark', q * .8, .02); } else if (c.wheel === 'twin') for (let k = 0; k < 7; k++) { const a = k * 2 * PI / 7 + W; spoke(a - .10, .026, .024); spoke(a + .10, .026, .024); spoke(a, .03, .05, 'cRimDark', q - .025, .02); } else if (c.wheel === 'multi') for (let k = 0; k < 18; k++) spoke(k * PI / 9, .018, .024, k % 2 ? 'cRim' : 'cRimDark'); else for (let k = 0; k < 10; k++) { const a = k * PI / 5 + W; spoke(a, .024, .046); spoke(a, .012, .020, 'cRimDark', q - .03, .044); } }

return {car,CARS};
}
