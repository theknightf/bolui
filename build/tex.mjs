// Procedural PBR textures. Every map is generated here, nothing is downloaded.
// node tex.mjs [name ...]   -> out/tex/<name>_{c,n,r}.jpg  + out/tex/<name>.json (average colour)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import sharp from 'sharp';

const OUT = new URL('./out/tex/', import.meta.url);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
// value noise, periodic in px,py cells
function vn(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const x0 = mod(xi, px), x1 = mod(xi + 1, px), y0 = mod(yi, py), y1 = mod(yi + 1, py);
  return lerp(lerp(hash(x0, y0, s), hash(x1, y0, s), u), lerp(hash(x0, y1, s), hash(x1, y1, s), u), v);
}
function fbm(u, v, fx, fy, oct, s, g = .5) { let a = 1, t = 0, n = 0; for (let i = 0; i < oct; i++) { t += a * vn(u * fx, v * fy, fx, fy, s + i * 17); n += a; a *= g; fx *= 2; fy *= 2; } return t / n; }
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ramp = (st, t) => { t = clamp(t) * (st.length - 1); const i = Math.min(st.length - 2, t | 0); return mix(st[i], st[i + 1], t - i); };

// u across grain, v along grain. returns [tone 0..1, pore 0..1]
function wood(u, v, s, fx = 10) {
  const w = fbm(u, v, 3, 1, 3, s) - .5;
  const d = u + w * .16;
  const rings = .5 + .5 * Math.sin((d * fx + fbm(u, v, 4, 1, 2, s + 9) * 3.2) * 6.283);
  const fine = fbm(u, v, 110, 3, 3, s + 31), str = fbm(u, v, 32, 2, 3, s + 5);
  const pore = ss(.60, .78, vn(u * 340, v * 11, 340, 11, s + 77)) * (.35 + .65 * rings);
  return [clamp(.12 + .34 * rings * str * 1.5 + .34 * fine + .22 * str), pore];
}
const T = {
  oakFloor: { w: 2048, h: 2048, m: [2.4, 2.4], n: 3.2, f(u, v) { // 12 rows x 20cm, staggered 1.2m boards, grain along u
    const R = 12, row = Math.floor(v * R), off = [0, .37, .18, .61, .44, .09, .72, .29, .53, .14, .66, .4][row];
    const L = 2, x = mod(u + off, 1) * L, b = Math.floor(x), fu = x - b, fv = v * R - row, id = row * 7 + b * 131;
    const [t, p] = wood(fv * .5 + hash(id, 1, 3) * .5, fu, 100 + id, 5);
    const e = Math.min(fv * 200, (1 - fv) * 200, fu * 1200, (1 - fu) * 1200), gap = 1 - ss(.4, 1.8, e);
    let c = ramp([hex(0xc9a67c), hex(0xb8916a), hex(0x9b7650)], t * .9 + p * .35);
    const tint = .93 + hash(id, 2, 5) * .13; c = c.map((k, i) => k * tint * (i == 2 ? .97 + hash(id, 3, 5) * .06 : 1));
    return [mix(c, hex(0x3d2a1b), gap * .85), .6 - gap * .8 - p * .14 - t * .05, .40 + p * .15 + gap * .3 + t * .06];
  } },
  oak: { w: 1024, h: 1024, m: [1, 1.6], n: 1.6, f(u, v) { const [t, p] = wood(u, v, 11, 9); return [ramp([hex(0xd2b48f), hex(0xc3a07a), hex(0xa8845d)], t + p * .25), .5 - p * .16, .5 + p * .12]; } },
  walnut: { w: 1024, h: 1024, m: [1, 1.6], n: 1.6, f(u, v) { const [t, p] = wood(u, v, 47, 8); return [ramp([hex(0x8a6245), hex(0x6d4a32), hex(0x46301f)], t * 1.05 + p * .3), .5 - p * .18, .42 + p * .16]; } },
  stoneFloor: { w: 2048, h: 2048, m: [2.4, 2.4], n: 1.2, f(u, v) { // 60x120 honed limestone porcelain
    const cx = u * 2, row = Math.floor(v * 4), x = cx + (row % 2) * .5, tx = mod(Math.floor(x), 2), fx = x - Math.floor(x), fy = v * 4 - row, id = tx * 13 + row * 7;
    const g = 1 - ss(.9, 2.2, Math.min(fx * 1200, (1 - fx) * 1200, fy * 600, (1 - fy) * 600));
    const ou = hash(id, 1, 1), ov = hash(id, 2, 1), U = mod(u * .5 + ou, 1), V = mod(v * .5 + ov, 1);
    const cl = fbm(U, V, 4, 7, 5, 200), wv = fbm(U, V, 6, 3, 4, 260) - .5;
    const vein = Math.pow(1 - Math.abs(2 * fbm(U, mod(V + wv * .22, 1), 3, 9, 4, 300) - 1), 14);
    let c = ramp([hex(0xd9cebd), hex(0xe4dbcc), hex(0xece5d9)], cl * 1.5 - .25); c = mix(c, hex(0xbfae96), vein * .42);
    c = mix(c, hex(0xf2ede4), ss(.62, .8, fbm(U, V, 24, 40, 3, 340)) * .35);
    const tt = .975 + hash(id, 5, 1) * .05; c = c.map(k => k * tt);
    return [mix(c, hex(0xb3a793), g * .9), .5 - g * .35, .20 + g * .5 + (cl - .5) * .16];
  } },
  bathFloor: { w: 1024, h: 1024, m: [1.2, 1.2], n: 1.4, f(u, v) {
    const x = u * 2, y = v * 2, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, id = i + j * 2;
    const g = 1 - ss(.9, 2.2, Math.min(fx, 1 - fx, fy, 1 - fy) * 600);
    const U = mod(u + hash(id, 1, 8), 1), V = mod(v + hash(id, 2, 8), 1);
    let c = ramp([hex(0x9d9181), hex(0xb0a593), hex(0xbfb5a4)], fbm(U, V, 5, 5, 6, 400) * 1.5 - .25);
    c = mix(c, hex(0x7f7466), ss(.7, .82, fbm(U, V, 60, 60, 2, 420)) * .4);
    return [mix(c, hex(0x857b6d), g * .8), .5 - g * .35, .46 + g * .3];
  } },
  travWall: { w: 1024, h: 1024, m: [1.2, 1.2], n: 2.2, f(u, v) { // vein-cut travertine 60x120
    const y = v * 2, j = Math.floor(y), fy = y - j, g = 1 - ss(.7, 1.8, Math.min(fy, 1 - fy, u, 1 - u) * 600);
    const U = mod(u + j * .37, 1), V = mod(v + j * .21, 1), w = fbm(U, V, 2, 2, 3, 500) - .5;
    const b = fbm(U, mod(V + w * .06, 1), 2, 26, 4, 520);
    let c = ramp([hex(0xc4b096), hex(0xd6c5ad), hex(0xe5d8c4)], b * 1.7 - .35);
    const hole = ss(.70, .80, fbm(U, V, 14, 90, 2, 560)) * ss(.45, .6, b);
    return [mix(mix(c, hex(0xa38c70), hole * .7), hex(0xb7a58c), g * .8), .5 - hole * .3 - g * .3, .5 + hole * .2];
  } },
  tileWall: { w: 1024, h: 1024, m: [.6, .6], n: 3, f(u, v) { // handmade stacked tile 7.5x30
    const x = u * 8, y = v * 2, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, id = i + j * 8;
    const e = Math.min(Math.min(fx, 1 - fx) * 75, Math.min(fy, 1 - fy) * 300), g = 1 - ss(.9, 1.7, e), ed = ss(1.2, 5, e);
    const wob = fbm(u, v, 10, 5, 3, 600);
    let c = mix(hex(0xe6dfd2), hex(0xd6ccba), hash(id, 4, 9) * .7 + (wob - .5) * .5);
    return [mix(c, hex(0xc9c0b0), g), (.35 + ed * .15 + (wob - .5) * .10) * (1 - g) + .22 * g + (hash(id, 6, 9) - .5) * .02, .12 + g * .6 + (1 - ed) * .05];
  } },
  marble: { w: 2048, h: 2048, m: [2, 2], n: .3, f(u, v) { // calacatta
    const wx = fbm(u, v, 3, 3, 5, 700) - .5, wy = fbm(u, v, 3, 3, 5, 740) - .5;
    const U = mod(u + wx * .34, 1), V = mod(v + wy * .34, 1);
    const r1 = 1 - Math.abs(2 * fbm(mod(U + V, 1), mod(V, 1), 2, 3, 3, 760) - 1), r2 = 1 - Math.abs(2 * fbm(U, V, 5, 6, 4, 780) - 1);
    const big = Math.pow(r1, 22), soft = Math.pow(r1, 6), thin = Math.pow(r2, 34);
    const cl = fbm(u, v, 5, 5, 5, 800);
    let c = mix(hex(0xf3efe8), hex(0xe5dfd5), cl * 1.2 - .2); c = mix(c, hex(0xcabfae), soft * .4);
    c = mix(c, hex(0x8f8271), big * .72 * (.4 + cl)); c = mix(c, hex(0xa79a88), thin * .5);
    return [c, .5, .16 + big * .06];
  } },
  boucle: { w: 1024, h: 1024, m: [.36, .36], n: 7, f(u, v) {
    let h = 0; const N = 46; // looped yarn: worley-like bumps
    for (const [n, s, k] of [[N, 900, 1], [N * 1.5 | 0, 950, .7]]) {
      const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let d = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = mod(i + a, n), q = mod(j + b, n); const dx = i + a + hash(p, q, s) - x, dy = j + b + hash(p, q, s + 1) - y, an = hash(p, q, s + 2) * 3.14; const c = Math.cos(an), z = Math.sin(an); d = Math.min(d, Math.hypot((dx * c + dy * z) * .75, (dy * c - dx * z) * 1.25)); }
      h = Math.max(h, k * (1 - d * d * 1.3));
    }
    h = clamp(h) * .85 + .15 * vn(u * 400, v * 400, 400, 400, 5);
    return [mix(hex(0xb9ac99), hex(0xf0e9dd), ss(.1, .9, h)), h, .95];
  } },
  linen: { w: 1024, h: 1024, m: [.22, .22], n: 3.5, f(u, v) {
    const N = 120, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), over = (i + j) & 1;
    const tx = .75 + .5 * vn(i, v * 9, N, 9, 21), ty = .75 + .5 * vn(j, u * 9, N, 9, 22);
    const a = Math.sin((x - i) * 3.1416), b = Math.sin((y - j) * 3.1416);
    const h = over ? a * tx * (.55 + .45 * b) : b * ty * (.55 + .45 * a);
    return [mix(hex(0xc3b9a9), hex(0xffffff), clamp(h * .75 + .22 * fbm(u, v, 8, 8, 3, 23))), h * .8, .92];
  } },
  rug: { w: 1024, h: 1024, m: [1, 1], n: 6, f(u, v) {
    const N = 110, y = v * N, j = Math.floor(y), x = u * N * .62 + (j & 1) * .5, i = Math.floor(x);
    const h = Math.sqrt(clamp(1 - Math.pow((x - i - .5) * 1.9, 2) - Math.pow((y - j - .5) * 1.9, 2)));
    const k = hash(mod(i, 68), j, 41), wv = fbm(u, v, 5, 5, 4, 42);
    let c = mix(hex(0xd8cdbb), hex(0xeae2d4), k * .6 + wv * .4); const ln = Math.abs(mod(v * 4 + .06 * Math.sin(u * 12.566), 1) - .5) < .018;
    if (ln) c = hex(0x9c8870);
    return [c.map(q => q * (.72 + .3 * h)), h * .8 + k * .15, .97];
  } },
  leather: { w: 1024, h: 1024, m: [.4, .4], n: 2.6, f(u, v) {
    const n = 90, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = mod(i + a, n), q = mod(j + b, n), d = Math.hypot(i + a + hash(p, q, 61) - x, j + b + hash(p, q, 62) - y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const c = ss(0, .3, d2 - d1), m = fbm(u, v, 4, 4, 4, 63);
    return [mix(hex(0x7d4f30), hex(0xa36d45), clamp(c * .35 + m * .9 - .1)), c * .6 + m * .3, .48 + (1 - c) * .14 + (m - .5) * .15];
  } },
  paint: { w: 512, h: 512, m: [1.1, 1.1], n: .9, f(u, v) { const h = fbm(u, v, 60, 60, 4, 81) * .7 + fbm(u, v, 5, 5, 3, 82) * .3; const t = 1 - .015 * fbm(u, v, 4, 4, 3, 83); return [[255 * t, 255 * t, 255 * t], h, .86]; } },
  grass: { w: 1024, h: 1024, m: [1.6, 1.6], n: 4, f(u, v) {
    const a = fbm(u, v, 160, 34, 3, 90), b = fbm(u, v, 34, 160, 3, 91), h = Math.max(a, b), m = fbm(u, v, 5, 5, 4, 92);
    return [ramp([hex(0x24391a), hex(0x45682b), hex(0x6f8f3d), hex(0x93a955)], h * 1.7 - .55 + (m - .5) * .4), h, .9];
  } },
  paving: { w: 1024, h: 1024, m: [1.8, 1.8], n: 2.5, f(u, v) {
    const y = v * 6, j = Math.floor(y), x = u * 3 + (j % 2) * .5, i = mod(Math.floor(x), 3), fx = x - Math.floor(x), fy = y - j, g = 1 - ss(1.5, 4, Math.min(Math.min(fx, 1 - fx) * 600, Math.min(fy, 1 - fy) * 300)), n = fbm(u, v, 90, 90, 3, 95);
    const c = ramp([hex(0xa99c8b), hex(0xbcb09f), hex(0xcbc1b1)], hash(i, j, 96) * .6 + n * .6 - .1);
    return [mix(c, hex(0x7d7466), g * .8), .5 - g * .4 + n * .12, .82];
  } },
  leaf: { w: 256, h: 256, m: [1, 1], n: 2, f(u, v) { // one leaf: u across, v along
    const x = Math.abs(u - .5) * 2, mid = 1 - ss(.0, .07, x), side = Math.pow(.5 + .5 * Math.cos((v * 9 - x * 1.6) * 6.283), 18) * (1 - x * .5), n = fbm(u, v, 10, 10, 3, 97);
    return [mix(ramp([hex(0x2c4a22), hex(0x3f6530), hex(0x58803d)], n * 1.3 - .1), hex(0x9bb070), clamp(mid * .8 + side * .28)), .5 + side * .1 - mid * .3, .42 + n * .15];
  } },
};
// four painted rooms seen through a window, used on the apartment blocks
T.win = { w: 1024, h: 1024, m: [1, 1], flat: 1, f(u, v) {
  const i = (u * 2 | 0) + (v * 2 | 0) * 2, x = u * 2 % 1, y = v * 2 % 1; let c = ramp([hex(0xffdf9e), hex(0xf2b765), hex(0xc98640), hex(0x7d4c22)], y * .95 + .12 * (fbm(u, v, 6, 6, 3, 1400) - .5));
  const lx = [.62, .36, .5, .7][i], ly = [.30, .36, .24, .42][i], d = Math.hypot((x - lx) * 1.1, y - ly); c = mix(c, hex(0xfff3cf), Math.exp(-d * d * 26) * .95);
  if (y < .07) c = mix(c, hex(0xffe9bd), .6);
  const sil = (a, b, t, k = .8) => { if (x > a && x < b && y > t) c = mix(c, hex(0x2c190c), k); };
  if (i === 0) { sil(.3, .72, .76); sil(.36, .39, .5); } if (i === 1) { sil(.5, .82, .66); if (Math.hypot(x - .3, (y - .62) * .8) < .09 + .03 * Math.sin(Math.atan2(y - .62, x - .3) * 9)) c = mix(c, hex(0x33300f), .75); sil(.285, .315, .66); } if (i === 2) { sil(.26, .74, .82); sil(.48, .52, 0, .35); } if (i === 3) { sil(.24, .5, .55, .55); sil(.24, .8, .88); }
  const w = [.24, .17, .3, .2][i], e = Math.min(x, 1 - x); if (e < w) { const f = .5 + .5 * Math.sin(e * 150 + Math.sin(y * 5)); c = mix(c, mix(hex(0xa66d35), hex(0xf0c589), f), .82); c = c.map(k => k * (1 - .3 * y)); }
  return [c, .5, .5];
} };
T.water = { w: 512, h: 512, m: [2.6, 2.6], n: 5, f(u, v) { const a = fbm(u, v, 5, 5, 4, 1500), b = fbm(u, v, 9, 7, 3, 1520), h = 1 - Math.abs(2 * a - 1) * .6 - Math.abs(2 * b - 1) * .4; return [mix(hex(0xd8e8ea), hex(0xffffff), h), h, .06]; } };
// framed artworks (abstract, original)
const canvas = (u, v, s) => .93 + .1 * fbm(u, v, 256, 256, 2, s);
T.art1 = { w: 768, h: 1024, m: [1, 1], f(u, v) { let c = hex(0xe9e0d1); const w = (fbm(u, v, 3, 3, 4, 1001) - .5) * .05;
  const blob = (x, y, rx, ry, col, a = 1) => { const d = Math.hypot((u + w - x) / rx, (v + w - y) / ry); c = mix(c, col, a * ss(1.01, .985, d) * (.88 + .24 * (fbm(u, v, 30, 30, 3, 1010) - .5))); };
  blob(.36, .36, .27, .20, hex(0xb98a5e)); blob(.63, .56, .25, .27, hex(0x5b4636), .92); blob(.40, .72, .20, .10, hex(0xcdb596)); if (Math.abs(u + w * 2 - .5 - .16 * Math.sin(v * 5)) < .0035 && v > .12 && v < .9) c = hex(0x2a231d); return [c.map(k => k * canvas(u, v, 5)), .5, .85]; } };
T.art2 = { w: 1024, h: 768, m: [1, 1], f(u, v) { let c = ramp([hex(0xe4dccf), hex(0xd8c9b4)], v); const n = fbm(u, v, 3, 2, 6, 1101);
  for (let i = 0; i < 6; i++) { const y = .30 + i * .12 + (fbm(u, .5, 3 + i, 1, 5, 1120 + i * 9) - .5) * (.34 - i * .03); c = mix(c, [hex(0xcfbfa8), hex(0xb79f82), hex(0x9c8265), hex(0x7a634d), hex(0x594737), hex(0x3a2f27)][i], ss(y, y + .012, v) * (.8 + .3 * n)); }
  return [c.map(k => k * canvas(u, v, 6)), .5, .85]; } };
T.art3 = { w: 768, h: 1024, m: [1, 1], f(u, v) { let c = hex(0xf0eadf); const x = u - .5, y = v - .46;
  for (let i = 0; i < 9; i++) { const r = .06 + i * .042, d = Math.abs(Math.hypot(x * 1.0, y * 1.25) - r - (fbm(u, v, 2, 2, 3, 1200 + i) - .5) * .05); c = mix(c, hex(i % 3 ? 0x8b7257 : 0x2f2822), (1 - ss(.0025, .0065, d)) * .85 * (v > .5 && i % 2 ? .3 : 1)); }
  return [c.map(k => k * canvas(u, v, 7)), .5, .85]; } };
T.art4 = { w: 768, h: 1024, m: [1, 1], f(u, v) { let c = hex(0xe6ddce); const n = fbm(u, v, 4, 4, 5, 1301), e = (n - .5) * .03;
  const rect = (a, b, p, q, col) => { const d = Math.min(u + e - a, p - u - e, v + e - b, q - v - e); c = mix(c, col, ss(0, .012, d) * (.78 + .4 * n)); };
  rect(.14, .1, .86, .42, hex(0xa9ad95)); rect(.14, .45, .86, .62, hex(0xc49a6c)); rect(.14, .65, .86, .9, hex(0x4a3d33)); return [c.map(k => k * canvas(u, v, 8)), .5, .85]; } };

const lin = c => Math.pow(c / 255, 2.2);
async function make(name) {
  const t = T[name], { w, h } = t, C = Buffer.alloc(w * h * 3), Hh = new Float32Array(w * h), R = Buffer.alloc(w * h * 3), av = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [c, hh, r] = t.f((x + .5) / w, (y + .5) / h), i = y * w + x; Hh[i] = hh;
    for (let k = 0; k < 3; k++) { C[i * 3 + k] = clamp(c[k] + hash(x, y, k) - .5, 0, 255); av[k] += lin(C[i * 3 + k]); }
    R[i * 3] = 255; R[i * 3 + 1] = clamp(r) * 255;
  }
  const raw = { raw: { width: w, height: h, channels: 3 } }, art = name.startsWith('art') || !!t.flat;
  await sharp(C, raw).jpeg({ quality: 86, mozjpeg: true }).toFile(new URL(name + '_c.jpg', OUT).pathname.slice(1).replaceAll('%20', ' '));
  if (!art) {
    const N = Buffer.alloc(w * h * 3), s = t.n * (w / 1024);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (Hh[y * w + (x + 1) % w] - Hh[y * w + (x + w - 1) % w]) * s, dy = (Hh[((y + 1) % h) * w + x] - Hh[((y + h - 1) % h) * w + x]) * s, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 3;
      N[i] = 127.5 - dx / l * 127.5; N[i + 1] = 127.5 + dy / l * 127.5; N[i + 2] = 127.5 + 127.5 / l;
    }
    await sharp(N, raw).jpeg({ quality: 88, chromaSubsampling: '4:4:4' }).toFile(new URL(name + '_n.jpg', OUT).pathname.slice(1));
    await sharp(R, raw).resize(Math.min(w, 1024)).jpeg({ quality: 80 }).toFile(new URL(name + '_r.jpg', OUT).pathname.slice(1));
  }
  fs.writeFileSync(new URL(name + '.json', OUT), JSON.stringify({ avg: av.map(v => v / (w * h)), m: t.m, maps: !art }));
}
if (isMainThread) {
  fs.mkdirSync(OUT, { recursive: true });
  const q = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T); q.sort((a, b) => T[b].w * T[b].h - T[a].w * T[a].h);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(6, q.length) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 1 }); const next = () => q.length ? w.postMessage(q.shift()) : w.terminate().then(ok);
    w.on('message', m => { console.log(m, ((Date.now() - t0) / 1000).toFixed(1) + 's'); next(); }); w.on('error', no); next();
  })));
} else parentPort.on('message', async n => { await make(n); parentPort.postMessage(n); });
