// Photo-scanned CC0 materials (Poly Haven) -> out/tex/<name>_{c,n,r}.jpg. Colour is regraded to the interior palette; relief and gloss stay as scanned.
import sharp from 'sharp'; import fs from 'node:fs'; const SRC = process.env.PH || 'D:/boulevard-assets/tex/';
// name: [source, tile size m, output px, target average (linear rgb), saturation kept, contrast, roughness scale, roughness offset]
const S = {
  oakFloor: ['laminate_floor_02', 1.7, 2048, [.40, .265, .155], .8, 1, .85, 0],
  oak: ['oak_veneer_01', 1.83, 2048, [.47, .32, .19], .8, 1.05, 1, .06],
  walnut: ['walnut_veneer', 1.8, 2048, [.15, .078, .040], .9, 1.15, .95, 0],
  stoneFloor: ['marble_01', 1.5, 2048, [.64, .575, .485], .6, .9, .5, .03],
  bathFloor: ['terrazzo_tiles', 2.0, 2048, [.52, .46, .38], .45, 1.1, .8, 0],
  tileWall: ['long_white_tiles', 1.27, 2048, [.72, .665, .575], .55, .8, .7, 0],
  travWall: ['marble_01', 1.9, 2048, [.60, .515, .41], .85, 1.1, .6, .04],
  paint: ['beige_wall_001', 1.6, 2048, [.95, .95, .95], .0, .75, 1, 0],
  stucco: ['white_stucco', 2.0, 2048, [.95, .95, .95], .0, .8, 1, 0],
  boucle: ['curly_teddy_natural', .334, 1024, [.72, .665, .585], .6, .95, 1, 0],
  linen: ['rough_linen', .271, 1024, [.76, .725, .67], .0, 1, 1, 0],
  terry: ['terry_cloth', .365, 1024, [.78, .75, .70], .0, .9, 1, 0],
  leather: ['fabric_leather_02', .5, 1024, [.29, .125, .052], .9, 1, 1, 0],
  paving: ['patio_tiles', 2.15, 2048, [.40, .355, .295], .35, 1, 1, 0],
  grass: ['leafy_grass', 2.0, 2048, [.062, .092, .024], .35, 1, 1, 0],
  barkT: ['bark_platanus', 1.5, 1024, [.17, .13, .095], .7, 1, 1, 0],
  palmBark: ['palm_tree_bark', 1.3, 1024, [.27, .215, .155], .7, 1, 1, 0],
};
const L = new Float32Array(256).map((_, i) => { i /= 255; return i <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4; }), G = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
const raw = async (f, n) => (await sharp(f).resize(n, n, { kernel: 'lanczos3' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }));
async function one(name) {
  const [src, m, n, tgt, sat, con, rk, ro] = S[name], a = await raw(`${SRC}${src}_Diffuse.jpg`, n), d = a.data, N = n * n, lum = [0, 0, 0]; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) lum[k] += L[d[i * 3 + k]]; for (let k = 0; k < 3; k++) lum[k] /= N;
  const out = Buffer.alloc(N * 3), avg = [0, 0, 0];
  for (let i = 0; i < N; i++) { const q = [0, 1, 2].map(k => L[d[i * 3 + k]] / lum[k]), g = q[0] * .25 + q[1] * .6 + q[2] * .15; for (let k = 0; k < 3; k++) { const v = Math.pow(Math.max(.001, g + (q[k] - g) * sat), con) * tgt[k], w = v > .8 ? .8 + .2 * (1 - Math.exp(-(v - .8) / .2)) : v; avg[k] += w; out[i * 3 + k] = G(w); } }
  await sharp(out, { raw: { width: n, height: n, channels: 3 } }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toFile(`out/tex/${name}_c.jpg`);
  await sharp(`${SRC}${src}_nor_gl.jpg`).resize(n, n).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toFile(`out/tex/${name}_n.jpg`);
  const r = await raw(`${SRC}${src}_Rough.jpg`, n); let ra = 0; const rr = Buffer.alloc(N * 3); for (let i = 0; i < N; i++) { const v = Math.min(255, Math.max(10, r.data[i * 3] * rk + ro * 255)); ra += v; rr[i * 3] = 255; rr[i * 3 + 1] = v; } await sharp(rr, { raw: { width: n, height: n, channels: 3 } }).jpeg({ quality: 90 }).toFile(`out/tex/${name}_r.jpg`);
  fs.writeFileSync(`out/tex/${name}.json`, JSON.stringify({ avg: avg.map(v => v / N), m: [m, m], maps: true })); console.log(name, 'avg', avg.map(v => (v / N).toFixed(3)).join(' '), 'rough', (ra / N / 255).toFixed(2));
}
const want = process.argv.slice(2).filter(a => S[a]); for (const n of want.length ? want : Object.keys(S)) await one(n);
// rug: our own line pattern woven into the scanned pile (3 x 3 repeats of a 33 cm scan = 1 m)
if (!want.length || process.argv.includes('rug')) {
  const n = 2048, t = 683, src = SRC + 'curly_teddy_natural'; if (!fs.existsSync('out/tex/rug_pattern.jpg')) fs.copyFileSync('out/tex/rug_c.jpg', 'out/tex/rug_pattern.jpg');
  const tile = async f => { const b = await sharp(f).resize(t, t).toBuffer(); return sharp(await sharp({ create: { width: t * 3, height: t * 3, channels: 3, background: '#000' } }).composite([{ input: b, tile: true, top: 0, left: 0 }]).png().toBuffer()).resize(n, n).removeAlpha().raw().toBuffer(); };
  const c = await tile(src + '_Diffuse.jpg'), nn = await tile(src + '_nor_gl.jpg'), p = await sharp('out/tex/rug_pattern.jpg').resize(n, n).removeAlpha().raw().toBuffer(), N = n * n; let av = 0; for (let i = 0; i < N; i++) av += L[c[i * 3 + 1]]; av /= N; const avg = [0, 0, 0];
  for (let i = 0; i < N; i++) { const l = Math.pow(L[c[i * 3 + 1]] / av, 1.1); for (let k = 0; k < 3; k++) { const v = Math.min(.95, L[p[i * 3 + k]] * l); avg[k] += v; c[i * 3 + k] = G(v); } }
  const R = { raw: { width: n, height: n, channels: 3 } }; await sharp(c, R).jpeg({ quality: 92 }).toFile('out/tex/rug_c.jpg'); await sharp(nn, R).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toFile('out/tex/rug_n.jpg'); await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 255, g: 242, b: 0 } } }).jpeg().toFile('out/tex/rug_r.jpg');
  fs.writeFileSync('out/tex/rug.json', JSON.stringify({ avg: avg.map(v => v / N), m: [1, 1], maps: true })); console.log('rug');
}
