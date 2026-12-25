// Can a 40 cm wide visitor walk from the lobby into every room? Flood fill over the same collision data the tour uses.
import fs from 'node:fs'; const T = JSON.parse(fs.readFileSync(new URL('../model/tour.json', import.meta.url))), R = .2, S = .04, src = fs.readFileSync(new URL('../tour.js', import.meta.url), 'utf8');
const inR = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p, all = Object.keys(T.rooms);
const blocked = (x, z) => T.colliders.some(c => { const dx = x - Math.max(c[0], Math.min(c[2], x)), dz = z - Math.max(c[1], Math.min(c[3], z)); return dx * dx + dz * dz < R * R; }) || !all.some(k => inR(T.rooms[k].r, x, z, .14));
const seen = new Set(), q = [[Math.round(13.7 / S), Math.round(9.1 / S)]], area = {}; while (q.length) { const [i, j] = q.pop(), k = i * 10000 + j; if (seen.has(k) || blocked(i * S, j * S)) continue; seen.add(k); const r = all.find(n => inR(T.rooms[n].r, i * S, j * S)); area[r] = (area[r] || 0) + S * S; q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
const SPOT = eval('({' + src.match(/const SPOT = \{([\s\S]*?)\n\};/)[1] + '})');
for (const n of all) { const s = SPOT[n]; console.log(n.padEnd(10), area[n] ? 'reachable ' + area[n].toFixed(1) + ' m2' : 'NOT REACHABLE', '| start point', blocked(s[0], s[1]) ? 'BLOCKED' : seen.has(Math.round(s[0] / S) * 10000 + Math.round(s[1] / S)) ? 'ok' : 'CUT OFF'); }
