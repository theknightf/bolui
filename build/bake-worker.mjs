// Light transport worker: sun + sky through the windows + lamps + bounced light, traced against the real geometry.
import { parentPort, workerData as W } from 'node:worker_threads';
const { pos, nb, ni, triOrder, triMat, triPts, triLm, matAlb, matTwo, matCov, matOut, triOut, P, N, F, B0, B1, D, valid, texel, lmW, lights, windows, sun, skyK } = W;
let s0 = 1; const rnd = () => { s0 = Math.imul(s0 ^ (s0 >>> 15), 0x2c1b3c6d); s0 = Math.imul(s0 ^ (s0 >>> 12), 0x297a2d39); s0 ^= s0 >>> 15; s0 = (s0 + 0x6d2b79f5) | 0; return (s0 >>> 0) / 4294967296; };
const stack = new Int32Array(96); let through = false; let hT = 0, hU = 0, hV = 0, hTri = -1, hBack = false;
function trace(ox, oy, oz, dx, dy, dz, tmax, any) {
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0; stack[sp++] = 0; hT = tmax; hTri = -1;
  while (sp) {
    const n = stack[--sp], o = n * 6;
    let a = (nb[o] - ox) * ix, b = (nb[o + 3] - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a;
    a = (nb[o + 1] - oy) * iy; b = (nb[o + 4] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b;
    a = (nb[o + 2] - oz) * iz; b = (nb[o + 5] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b;
    if (t1 < 0 || t0 > t1 || t0 > hT) continue;
    const c = ni[n * 2 + 1], f = ni[n * 2];
    if (c === 0) { const ax = ni[n * 2 + 1 + 0] , l = n + 1, r = f; const k = W.nax[n]; const neg = k === 0 ? dx < 0 : k === 1 ? dy < 0 : dz < 0; if (neg) { stack[sp++] = l; stack[sp++] = r; } else { stack[sp++] = r; stack[sp++] = l; } continue; }
    for (let i = f; i < f + c; i++) {
      const p = i * 9, e1x = pos[p + 3], e1y = pos[p + 4], e1z = pos[p + 5], e2x = pos[p + 6], e2y = pos[p + 7], e2z = pos[p + 8];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-14 && det < 1e-14) continue; const inv = 1 / det, tx = ox - pos[p], ty = oy - pos[p + 1], tz = oz - pos[p + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-5 && t < hT) { let cv = matCov[triMat[i]]; if (through && W.thin[triMat[i]]) cv *= .16; if (cv < 1 && rnd() > cv) continue; hT = t; hU = u; hV = v; hTri = i; hBack = det < 0; if (any) return true; }
    }
  }
  return hTri >= 0;
}
const L = [0, 0, 0]; let A = true;
const sky = (dx, dy, dz) => { if (!A) { L[0] = L[1] = L[2] = 0; return; } const h = Math.max(0, dy), t = Math.pow(1 - h, 3); if (dy < -.02) { L[0] = .5; L[1] = .52; L[2] = .45; return; } const g = Math.max(0, dx * sun.d[0] + dy * sun.d[1] + dz * sun.d[2]) ** 6 * 1.1; L[0] = skyK * (.62 + .5 * t + g); L[1] = skyK * (.80 + .36 * t + g * .88); L[2] = skyK * (1.12 + .1 * t + g * .7); };
function hitL(E) { // outgoing radiance of the last hit = albedo * stored radiosity
  const m = triMat[hTri] * 3, k = hTri * 3; let r = 0, g = 0, b = 0;
  if (triPts[k] >= 0) { const a = triPts[k] * 3, c = triPts[k + 1] * 3, d = triPts[k + 2] * 3, w = 1 - hU - hV; r = w * E[a] + hU * E[c] + hV * E[d]; g = w * E[a + 1] + hU * E[c + 1] + hV * E[d + 1]; b = w * E[a + 2] + hU * E[c + 2] + hV * E[d + 2]; }
  else { const q = hTri * 6, w = 1 - hU - hV, x = Math.round(w * triLm[q] + hU * triLm[q + 2] + hV * triLm[q + 4]), y = Math.round(w * triLm[q + 1] + hU * triLm[q + 3] + hV * triLm[q + 5]), i = texel[y * lmW + x] * 3; if (i >= 0) { r = E[i]; g = E[i + 1]; b = E[i + 2]; } }
  L[0] = r * matAlb[m]; L[1] = g * matAlb[m + 1]; L[2] = b * matAlb[m + 2];
}
function direct(i) { through = !(F[i] & 2); const dim = through ? .55 : 1;
  const j = i * 3, nx = N[j], ny = N[j + 1], nz = N[j + 2], two = F[i] & 1, e = .0025; let r = 0, g = 0, b = 0;
  const ox = P[j] + nx * e, oy = P[j + 1] + ny * e, oz = P[j + 2] + nz * e;
  let c = nx * sun.d[0] + ny * sun.d[1] + nz * sun.d[2]; const cc = two ? Math.abs(c) * .7 : c;
  if (A && cc > 0) { const n = F[i] & 2 ? (W.hq ? 8 : 3) : W.hq ? 24 : 10, s = c < 0 ? -2 * e : 0; let v = 0; for (let k = 0; k < n; k++) { const q = .012, x = sun.d[0] + (rnd() - .5) * q, y = sun.d[1] + (rnd() - .5) * q, z = sun.d[2] + (rnd() - .5) * q; let jx = 0, jy = 0, jz = 0; if (through && i < W.vEnd) { const r1 = rnd() - .5, r2 = rnd() - .5, r3 = rnd() - .5, dt = r1 * nx + r2 * ny + r3 * nz; jx = (r1 - dt * nx) * .045; jy = (r2 - dt * ny) * .045; jz = (r3 - dt * nz) * .045; } if (!trace(ox + nx * s + jx, oy + ny * s + jy, oz + nz * s + jz, x, y, z, 200, true)) v++; } v *= cc / n * dim; r += v * sun.c[0]; g += v * sun.c[1]; b += v * sun.c[2]; }
  const o2 = F[i] & 2 ? 1 : 0, cut = o2 ? .012 : .0025; if (!A) for (const l of lights) { if (l.out !== o2) continue;
    if (l.a) { const n = l.n * (W.hq && !o2 ? 2 : 1), ex = l.b[0] - l.a[0], ey = l.b[1] - l.a[1], ez = l.b[2] - l.a[2], len = Math.hypot(ex, ey, ez), mx = (l.a[0] + l.b[0]) / 2 - ox, my = (l.a[1] + l.b[1]) / 2 - oy, mz = (l.a[2] + l.b[2]) / 2 - oz, md = Math.max(.05, Math.hypot(mx, my, mz) - len / 2); if (l.I[0] / (Math.PI * md * md) < cut) continue; let v = 0; for (let k = 0; k < n; k++) { const t = (k + rnd()) / n, x = l.a[0] + ex * t - ox, y = l.a[1] + ey * t - oy, z = l.a[2] + ez * t - oz, d = Math.hypot(x, y, z); let co = (nx * x + ny * y + nz * z) / d; if (two) co = Math.abs(co) * .7; if (co <= 0) continue; if (!trace(ox, oy, oz, x / d, y / d, z / d, d - .008, true)) v += co / Math.max(d * d, .0025); } v /= n * Math.PI; r += v * l.I[0]; g += v * l.I[1]; b += v * l.I[2]; continue; }
    const lx = l.p[0] - ox, ly = l.p[1] - oy, lz = l.p[2] - oz, d2 = lx * lx + ly * ly + lz * lz, amp = l.I[0] / (Math.PI * Math.max(d2, .004)); if (amp < cut) continue;
    const d = Math.sqrt(d2); let co = (nx * lx + ny * ly + nz * lz) / d; if (two) co = Math.abs(co) * .7; if (co <= 0) continue; let sp = 1; if (l.d) { const q = -(lx * l.d[0] + ly * l.d[1] + lz * l.d[2]) / d; if (q <= l.c1) continue; sp = Math.min(1, (q - l.c1) / (l.c0 - l.c1)); sp = sp * sp * (3 - 2 * sp); }
    const n = (l.r > .04 ? 5 : 2) * (W.hq && !o2 ? 3 : 1); let v = 0; for (let k = 0; k < n; k++) { const x = lx + (rnd() - .5) * 2 * l.r, y = ly + (rnd() - .5) * 2 * l.r, z = lz + (rnd() - .5) * 2 * l.r, q = Math.hypot(x, y, z); if (!trace(ox, oy, oz, x / q, y / q, z / q, q - .012, true)) v++; }
    const k = v / n * co * sp / (Math.PI * Math.max(d2, .012)); r += k * l.I[0]; g += k * l.I[1]; b += k * l.I[2];
  }
  D[j] = r; D[j + 1] = g; D[j + 2] = b;
}
function gather(i, E, O, n, wn) { through = !(F[i] & 2);
  const j = i * 3, nx = N[j], ny = N[j + 1], nz = N[j + 2], two = F[i] & 1, out = F[i] & 2, e = .0025; let r = 0, g = 0, b = 0, back = 0;
  const sg = nz >= 0 ? 1 : -1, a = -1 / (sg + nz), q = nx * ny * a, tx = 1 + sg * nx * nx * a, ty = sg * q, tz = -sg * nx, bx = q, by = sg + ny * ny * a, bz = -ny, r1 = rnd(), r2 = rnd();
  for (let k = 0; k < n; k++) {
    let u = (k + .5) / n + r1; u -= u | 0; let v = k * .61803398875 + r2; v -= v | 0; const R = Math.sqrt(u), ph = 6.2831853 * v, x = R * Math.cos(ph), y = R * Math.sin(ph); let z = Math.sqrt(1 - u), s = e; if (two && k & 1) { z = -z; s = -e; }
    const dx = x * tx + y * bx + z * nx, dy = x * ty + y * by + z * ny, dz = x * tz + y * bz + z * nz;
    if (trace(P[j] + nx * s, P[j + 1] + ny * s, P[j + 2] + nz * s, dx, dy, dz, 120, false)) { if (hBack && !matTwo[triMat[hTri]]) { if (hT < 1.2) back++; continue; } if (hT < .012 && !out) { back++; continue; } if (hT < .3 && F[i] & 4) back++; if (A && !out && triOut[hTri]) continue; hitL(E); r += L[0]; g += L[1]; b += L[2]; }
    else if (out) { sky(dx, dy, dz); r += L[0]; g += L[1]; b += L[2]; }
  }
  r /= n; g /= n; b /= n; if (n > 40 || (out && n > 14)) valid[i] = back > n * (two ? .8 : F[i] & 4 ? .42 : .3) ? 0 : 1;
  if (A && !out) for (const w of windows) { // everything that arrives through a window opening
    const cx = P[j] - w.c[0], cy = P[j + 1] - w.c[1], cz = P[j + 2] - w.c[2], sd = cx * w.n[0] + cz * w.n[2]; if (sd < .01 || cx * cx + cz * cz > 110) continue;
    const m = wn, ar = w.A / (m * m) / Math.PI; let any = 0; 
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      if (y * m + x >= m * m / 3 && !any && m > 3) break; const id = (y * m + x) * 7 % (m * m), a0 = ((id % m) + rnd()) / m - .5, b0 = (((id / m) | 0) + rnd()) / m - .5;
      const lx = w.c[0] + w.u[0] * a0 * w.w - P[j], ly = w.c[1] + b0 * w.h - P[j + 1], lz = w.c[2] + w.u[2] * a0 * w.w - P[j + 2], d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2), dx = lx / d, dy = ly / d, dz = lz / d;
      let co = nx * dx + ny * dy + nz * dz; if (two) co = Math.abs(co) * .5; if (co <= 0) continue; const cw = -(dx * w.n[0] + dz * w.n[2]); if (cw <= 0) continue;
      const hit = trace(P[j] + nx * e, P[j + 1] + ny * e, P[j + 2] + nz * e, dx, dy, dz, 120, false); if (hit && (hT < d - .08 || !triOut[hTri])) continue; any = 1; if (hit) hitL(E); else sky(dx, dy, dz);
      const k = co * cw * ar / Math.max(d2, .02) * 1.9; r += L[0] * k; g += L[1] * k; b += L[2] * k;
    }
  }
  O[j] = D[j] + r; O[j + 1] = D[j + 1] + g; O[j + 2] = D[j + 2] + b;
}
// wall points hidden behind a skirting or a frame must never reach the light map
function hidden(i) { const j = i * 3, nx = N[j], ny = N[j + 1], nz = N[j + 2], sg = nz >= 0 ? 1 : -1, a = -1 / (sg + nz), q = nx * ny * a, tx = 1 + sg * nx * nx * a, ty = sg * q, tz = -sg * nx, bx = q, by = sg + ny * ny * a, bz = -ny, r1 = rnd(), r2 = rnd(), n = 48, e = .0025; through = false; let back = 0;
  for (let k = 0; k < n; k++) { let u = (k + .5) / n + r1; u -= u | 0; let v = k * .61803398875 + r2; v -= v | 0; const R = Math.sqrt(u), ph = 6.2831853 * v, x = R * Math.cos(ph), y = R * Math.sin(ph), z = Math.sqrt(1 - u); if (trace(P[j] + nx * e, P[j + 1] + ny * e, P[j + 2] + nz * e, x * tx + y * bx + z * nx, x * ty + y * by + z * ny, x * tz + y * bz + z * nz, 1.2, false) && ((hBack && !matTwo[triMat[hTri]]) || hT < .012)) back++; }
  valid[i] = back > n * .3 ? 0 : 1; }
parentPort.on('message', ({ job, a, b, pass, n, nOut, wn, set }) => { A = set === 'A'; if (job === 'hidden') { for (let i = a; i < b; i++) if (i >= W.vEnd && !(F[i] & 2)) { s0 = Math.imul(i + 1, 0x9E3779B1); rnd(); rnd(); hidden(i); } parentPort.postMessage(0); return; }
  const E = pass & 1 ? B0 : B1, O = pass & 1 ? B1 : B0;
  for (let i = a; i < b; i++) { if (W.keep[i] || W.day && F[i] & 2) continue; s0 = Math.imul(i + 1, 0x9E3779B1) ^ (pass * 7919); rnd(); rnd(); if (job === 'direct') { direct(i); const j = i * 3; B0[j] = D[j]; B0[j + 1] = D[j + 1]; B0[j + 2] = D[j + 2]; } else gather(i, E, O, F[i] & 2 ? nOut : n, wn); }
  parentPort.postMessage(0);
});
