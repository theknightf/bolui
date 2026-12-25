// Type U floor plan, in metres. x = right on the drawing, z = down on the drawing, y = up.
// Room sizes come from the red dimensions on the PDF. Heights are NOT on the PDF: they are assumptions.
export const H = 2.85;

export const rooms = {
  Living:   { ar: 'المعيشة والاستقبال والطعام', en: 'Living, reception, dining', r: [9.98, .12, 14.33, 7.41], floor: 'stoneFloor', wall: 'paint' },
  Corridor: { ar: 'الطرقة', en: 'Hallway', r: [4.25, 3.19, 9.86, 4.29], floor: 'stoneFloor', wall: 'paint' },
  Bedroom2: { ar: 'غرفة نوم ٢', en: 'Bedroom 2', r: [2.14, .12, 6.14, 3.07], floor: 'oakFloor', wall: 'paintSage' },
  Bedroom3: { ar: 'غرفة نوم ٣', en: 'Bedroom 3', r: [6.26, .12, 9.86, 3.07], floor: 'oakFloor', wall: 'paintSand' },
  Master:   { ar: 'غرفة النوم الرئيسية', en: 'Master bedroom', r: [.13, 3.19, 4.13, 6.84], floor: 'oakFloor', wall: 'paint' },
  Dressing: { ar: 'غرفة الملابس', en: 'Dressing', r: [.13, 6.96, 2.38, 8.72], floor: 'oakFloor', wall: 'paint' },
  MasterWC: { ar: 'الحمام الخاص', en: 'Private bathroom', r: [2.48, 6.96, 4.13, 8.72], floor: 'bathFloor', wall: 'travWall' },
  Bath:     { ar: 'الحمام', en: 'Main bathroom', r: [4.25, 4.41, 6.05, 7.41], floor: 'bathFloor', wall: 'tileWall' },
  Kitchen:  { ar: 'المطبخ', en: 'Kitchen', r: [6.15, 4.41, 9.86, 7.41], floor: 'stoneFloor', wall: 'paint' },
  GuestWC:  { ar: 'دورة المياه', en: 'Guest WC', r: [8.66, 7.53, 10.73, 8.74], floor: 'bathFloor', wall: 'travWall' },
  Lobby:    { ar: 'مدخل العمارة', en: 'Building lobby', r: [10.85, 7.53, 14.45, 9.6], floor: 'stoneFloor', wall: 'paintSand' },
  Terrace:  { ar: 'التراس', en: 'Terrace', r: [0, 1.66, 2.02, 3.07], floor: 'paving', wall: 'facade', open: true },
};

// Solid wall rectangles [x0,z0,x1,z1]
export const walls = [
  [2.02, 0, 14.45, .12], [2.02, .12, 2.14, 3.07], [6.14, .12, 6.26, 3.07], [9.86, .12, 9.98, 3.19],
  [14.33, .12, 14.45, 7.53], [0, 3.07, 9.98, 3.19], [0, 3.19, .13, 8.84], [4.13, 3.19, 4.25, 8.84],
  [4.25, 4.29, 9.98, 4.41], [6.05, 4.41, 6.15, 7.41], [9.86, 4.29, 9.98, 7.41], [9.86, 3.19, 9.98, 4.29],
  [4.25, 7.41, 14.45, 7.53], [.13, 6.84, 4.13, 6.96], [2.38, 6.96, 2.48, 8.72], [.13, 8.72, 4.25, 8.84],
  [8.54, 7.53, 8.66, 8.86], [10.73, 7.53, 10.85, 9.72], [8.66, 8.74, 10.73, 8.86],
  [10.85, 9.6, 14.57, 9.72], [14.45, 7.41, 14.57, 9.6],
  // columns drawn hatched on the plan
  [2.02, 0, 2.32, .58], [9.68, 0, 9.98, .58], [4.13, 6.91, 4.43, 7.53], [0, 2.58, .30, 3.19],
  [0, 8.52, .52, 8.84], [8.36, 7.53, 8.66, 8.12], [12.46, 7.11, 13.07, 7.53],
];

// Openings cut in walls. axis = wall direction. hinge/swing describe the leaf exactly as drawn.
export const openings = [
  { id: 'Win_Bedroom2', kind: 'window', r: [4.13, 0, 5.92, .12], y: [.9, 2.4], room: 'Bedroom2', panes: 3 },
  { id: 'Win_Bedroom3', kind: 'window', r: [7.60, 0, 9.39, .12], y: [.9, 2.4], room: 'Bedroom3', panes: 3 },
  { id: 'Win_Living', kind: 'window', r: [11.31, 0, 13.41, .12], y: [.45, 2.4], room: 'Living', panes: 3 },
  { id: 'Win_Bath', kind: 'window', r: [4.66, 7.41, 5.45, 7.53], y: [1.5, 2.3], room: 'Bath', panes: 1 },
  { id: 'Win_Kitchen', kind: 'window', r: [7.27, 7.41, 8.08, 7.53], y: [1.12, 2.3], room: 'Kitchen', panes: 1 },
  { id: 'Win_MasterWC', kind: 'window', r: [4.13, 7.60, 4.25, 8.43], y: [1.5, 2.3], room: 'MasterWC', panes: 1 },
  { id: 'Win_GuestWC', kind: 'window', r: [8.54, 8.12, 8.66, 8.53], y: [1.5, 2.3], room: 'GuestWC', panes: 1 },
  { id: 'Slider_Terrace', kind: 'slider', r: [.63, 3.07, 1.83, 3.19], y: [0, 2.35], room: 'Master' },
  { id: 'Door_Bedroom2', kind: 'door', r: [4.67, 3.07, 5.57, 3.19], y: [0, 2.2], room: 'Bedroom2', hinge: [5.57, 3.07], dir: [0, -1] },
  { id: 'Door_Bedroom3', kind: 'door', r: [7.22, 3.07, 8.12, 3.19], y: [0, 2.2], room: 'Bedroom3', hinge: [7.22, 3.07], dir: [0, -1] },
  { id: 'Door_Master', kind: 'door', r: [4.13, 3.34, 4.25, 4.19], y: [0, 2.2], room: 'Master', hinge: [4.13, 3.34], dir: [-1, 0] },
  { id: 'Door_Bath', kind: 'door', r: [5.09, 4.29, 5.90, 4.41], y: [0, 2.2], room: 'Bath', hinge: [5.90, 4.41], dir: [0, 1] },
  { id: 'Door_Kitchen', kind: 'door', r: [7.68, 4.29, 8.52, 4.41], y: [0, 2.2], room: 'Kitchen', hinge: [8.52, 4.41], dir: [0, 1] },
  { id: 'Door_MasterWC', kind: 'door', r: [2.38, 7.06, 2.48, 7.80], y: [0, 2.2], room: 'MasterWC', hinge: [2.48, 7.06], dir: [1, 0] },
  { id: 'Door_GuestWC', kind: 'door', r: [10.04, 7.41, 10.73, 7.53], y: [0, 2.2], room: 'GuestWC', hinge: [10.73, 7.53], dir: [0, 1] },
  { id: 'Door_Entrance', kind: 'entrance', r: [13.26, 7.41, 14.15, 7.53], y: [0, 2.3], room: 'Living', hinge: [14.15, 7.41], dir: [0, -1] },
  { id: 'Arch_Dressing', kind: 'arch', r: [1.17, 6.84, 2.38, 6.96], y: [0, 2.3], room: 'Dressing' },
  { id: 'Arch_Living', kind: 'arch', r: [9.86, 3.19, 9.98, 4.29], y: [0, 2.55], room: 'Corridor' },
];

const uniq = a => [...new Set(a.map(v => +v.toFixed(4)))].sort((p, q) => p - q);
const inside = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];

// Cell decomposition -> watertight list of rectangles, grouped into planar charts for the lightmap.
export function shell() {
  const B = [-1, -1, 15.5, 10.7];
  const rs = [...walls, ...openings.map(o => o.r), ...Object.values(rooms).map(r => r.r), B];
  const X = uniq(rs.flatMap(r => [r[0], r[2]])), Z = uniq(rs.flatMap(r => [r[1], r[3]]));
  const cell = (i, j) => {
    if (i < 0 || j < 0 || i >= X.length - 1 || j >= Z.length - 1) return { room: 'Out', solid: [] };
    const x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2;
    if (walls.some(w => inside(w, x, z))) {
      const o = openings.find(o => inside(o.r, x, z));
      if (!o) return { solid: [[0, H]], room: null };
      const s = []; if (o.y[0] > 0) s.push([0, o.y[0]]); s.push([o.y[1], H]);
      return { solid: s, room: o.room, open: o };
    }
    const n = Object.keys(rooms).find(k => inside(rooms[k].r, x, z));
    return { solid: [], room: n || 'Out' };
  };
  const C = X.map((_, i) => Z.map((_, j) => cell(i, j)));
  const at = (i, j) => (C[i] && i < X.length - 1 && j >= 0 && j < Z.length - 1) ? C[i][j] : { room: 'Out', solid: [] };
  const sub = (a, b) => { // intervals a minus b
    let r = a.map(v => [...v]);
    for (const [p, q] of b) r = r.flatMap(([u, v]) => q <= u || p >= v ? [[u, v]] : [[u, p], [q, v]].filter(w => w[1] - w[0] > 1e-6));
    return r;
  };
  const quads = [];
  const wallMat = c => c.room === 'Out' ? 'facade' : c.open ? (c.open.kind === 'window' || c.open.kind === 'slider' ? 'paint' : 'trim') : rooms[c.room].wall;
  const push = (room, mat, axis, sign, plane, a0, a1, b0, b1) => quads.push({ room, mat, axis, sign, plane, a0, a1, b0, b1 });
  for (let i = -1; i < X.length - 1; i++) for (let j = -1; j < Z.length - 1; j++) {
    const c = at(i, j);
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const d = at(i + di, j + dj), ax = di ? 0 : 2;
      const pl = di ? X[i + 1] : Z[j + 1];
      const a = di ? [Z[j], Z[j + 1]] : [X[i], X[i + 1]];
      if (a[0] === undefined || a[1] === undefined || pl === undefined) continue;
      for (const [y0, y1] of sub(c.solid, d.solid)) if (d.room) push(d.room, wallMat(d), ax, 1, pl, a[0], a[1], y0, y1);
      for (const [y0, y1] of sub(d.solid, c.solid)) if (c.room) push(c.room, wallMat(c), ax, -1, pl, a[0], a[1], y0, y1);
    }
    if (i < 0 || j < 0) continue;
    const q = [X[i], X[i + 1], Z[j], Z[j + 1]];
    if (c.open) {
      const o = c.open, rm = o.room;
      if (o.y[0] > 0) push(rm, 'paint', 1, 1, o.y[0], ...q); else push(rm, rooms[rm].floor, 1, 1, 0, ...q);
      push(rm, 'trim', 1, -1, o.y[1], ...q);
    } else if (!c.solid.length && c.room !== 'Out') {
      push(c.room, rooms[c.room].floor, 1, 1, 0, ...q);
      push(c.room, c.room === 'Terrace' ? 'facade' : 'ceiling', 1, -1, H, ...q);
    }
  }
  // merge along a, then b
  const merge = (list, k0, k1, same) => {
    const m = new Map();
    for (const q of list) { const k = same.map(s => q[s]).join('|'); (m.get(k) || m.set(k, []).get(k)).push(q); }
    return [...m.values()].flatMap(g => {
      g.sort((p, q) => p[k0] - q[k0]); const r = [{ ...g[0] }];
      for (const q of g.slice(1)) { const l = r[r.length - 1]; Math.abs(l[k1] - q[k0]) < 1e-6 ? l[k1] = q[k1] : r.push({ ...q }); }
      return r;
    });
  };
  const base = ['room', 'mat', 'axis', 'sign', 'plane'];
  return merge(merge(quads, 'a0', 'a1', [...base, 'b0', 'b1']), 'b0', 'b1', [...base, 'a0', 'a1']);
}
