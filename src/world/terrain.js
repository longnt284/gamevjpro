// The map as pure maths: used by the simulation, the renderer and the tests alike.
export const HALF = 600, STEP = 2, N = (HALF * 2) / STEP + 1;
const { floor, sqrt, min, max, abs, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
/** integer hash, identical in every browser */
export const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const noise = (x, y, s = 0) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
export const fbm = (x, y, s = 0, o = 4) => { let a = .5, r = 0, t = 0; for (let k = 0; k < o; k++) { r += a * noise(x, y, s + k); t += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; a *= .5; } return r / t; };

export const VOLCANO = { x: -300, z: -300, r: 230, h: 150, crater: 34 };
export const LAKES = [[70, 60, 95], [-190, 210, 70], [300, -190, 55], [330, 300, 60]];
const RIVERS = [[[-170, -190], [-110, -90], [-30, -20], [70, 60], [150, 170], [210, 300], [260, 420], [300, 640]], [[-190, 210], [-90, 170], [0, 110], [70, 60]], [[300, -190], [210, -90], [140, -10], [70, 60]]];
const segd = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function riverDist(x, z) { let d = 1e9; x += (fbm(x / 60, z / 60, 90, 2) - .5) * 46; z += (fbm(x / 60, z / 60, 95, 2) - .5) * 46; for (const r of RIVERS) for (let i = 1; i < r.length; i++) d = min(d, segd(x, z, r[i - 1], r[i])); return d; }
/** dry north-east with mesas, wet south, forest elsewhere */
export const biome = (x, z) => {
  const n = fbm(x / 170, z / 170, 40, 3) - .5, dry = sstep(.56, .74, .5 + (x - z) / 1500 + n * .9), wet = sstep(.55, .75, .5 + (z - x * .35) / 1500 + n * .7) * (1 - dry);
  const vd = hypot(x - VOLCANO.x, z - VOLCANO.z), ash = 1 - sstep(150, 285, vd + n * 90); const forest = sstep(.42, .6, fbm(x / 95, z / 95, 60, 3)) * (1 - dry * .8) * (1 - ash);
  return { dry, wet, ash, forest };
};
function raw(x, z) {
  const b = biome(x, z); let h = 5.5 + (fbm(x / 210, z / 210, 1, 5) - .42) * 46 + (fbm(x / 38, z / 38, 9, 3) - .5) * 4.2 + (fbm(x / 9, z / 9, 14, 2) - .5) * .5;
  h = lerp(h, 3 + (h - 3) * .32, b.wet); // swamp is flat
  const m = fbm(x / 80, z / 80, 30, 3); h += b.dry * (sstep(.525, .6, m) * 17 + sstep(.625, .69, m) * 12); // stepped mesas
  const vd = hypot(x - VOLCANO.x, z - VOLCANO.z), k = clamp(1 - vd / VOLCANO.r); if (k > 0) { const rid = (fbm((x - z) / 26, (x + z) / 26, 70, 3) - .5) * 22 * k; let c = VOLCANO.h * k ** 1.75 + rid; const rim = VOLCANO.h * (1 - VOLCANO.crater / VOLCANO.r) ** 1.75; if (vd < VOLCANO.crater) c = rim - 20 * (1 - (vd / VOLCANO.crater) ** 2); h = lerp(h, max(h, 0) * .5 + c, sstep(0, .2, k)); }
  h = max(h, 1.6 + (h - 1.6) * .25);
  let w = riverDist(x, z) / 15; for (const [a, c, r] of LAKES) w = min(w, max(0, hypot(x - a, z - c) - r + 30 + (fbm(x / 34, z / 34, 77, 2) - .5) * 44) / 30);
  h = lerp(-3.4, h, sstep(.35, 2.3, w)) - (w < .35 ? (1 - w / .35) * 1.6 : 0);
  const e = max(abs(x), abs(z)) * .55 + hypot(x, z) * .45 + (fbm(x / 70, z / 70, 80, 3) - .5) * 90; h = lerp(h, -16, sstep(500, 590, e));
  return h;
}
export class Terrain {
  constructor() { const g = (this.g = new Float32Array(N * N)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = raw(i * STEP - HALF, j * STEP - HALF); }
  height(x, z) { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, g = this.g, k = j * N + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + N] * (1 - a) + g[k + N + 1] * a) * b; }
  normal(x, z, o, e = 1.5) { o.x = this.height(x - e, z) - this.height(x + e, z); o.z = this.height(x, z - e) - this.height(x, z + e); o.y = 2 * e; const l = hypot(o.x, o.y, o.z); o.x /= l; o.y /= l; o.z /= l; return o; }
  slope(x, z) { const e = 2, dx = this.height(x + e, z) - this.height(x - e, z), dz = this.height(x, z + e) - this.height(x, z - e); return hypot(dx, dz) / (2 * e); }
}

// ---- what grows where: same list for everybody -------------------------------------
export const TREE = { araucaria: 0, redwood: 1, treefern: 2, cycad: 3, ginkgo: 4, rock: 5, log: 6, calamite: 7, palm: 8, scaletree: 9 };
/** plants that can be eaten. fx = what it does besides feeding; min = weight needed to reach it */
const f = (name, value, regrow, r, o = {}) => ({ name, value, regrow, r, min: 0, ...o });
export const FOOD = [
  f('Dương xỉ non', 1.6, 45, .7), f('Tuế có nón', 7, 70, 1.1), f('Bạch quả non', 32, 90, 1.6, { min: 150 }), f('Nấm thịt', 4, 60, .6, { any: 1 }),
  f('Hoa Dung Nham', 3, 90, .8, { fx: 'rage', dur: 14, tip: 'Đòn mạnh thêm 35%', col: 0xff5a1e }), f('Nấm Lam', 3, 80, .8, { fx: 'heal', tip: 'Hồi 40% máu, hết độc và cháy', col: 0x3fc4ff }),
  f('Dương Xỉ Gió', 3, 80, .9, { fx: 'speed', dur: 13, tip: 'Chạy nhanh thêm 35%', col: 0x7dffd0 }), f('Tuế Thép', 4, 90, 1, { fx: 'armor', dur: 14, tip: 'Đỡ 45% sát thương', col: 0xc4d4e4 }),
  f('Quả Gai', 3, 90, .9, { fx: 'thorn', dur: 16, tip: 'Kẻ cắn bạn bị độc và dội đòn', col: 0xa8e838 }), f('Sen Hồ', 3, 80, 1, { fx: 'water', tip: 'Hết khát, gột sạch hiệu ứng xấu', col: 0xff9ad0 }),
  f('Hoa Sét', 3, 110, .8, { fx: 'reset', tip: 'Cả ba chiêu hồi ngay', col: 0xffe23a }), f('Nấm Đêm', 3, 100, .8, { fx: 'hide', dur: 10, tip: 'Tàng hình, thú không thấy bạn', col: 0x9a4bff }),
  f('Dâu Khổng Lồ', 6, 120, 1, { fx: 'giant', dur: 14, tip: 'To thêm 25%', col: 0xff3a5e }), f('Quả Nổ', 0, 70, .9, { fx: 'boom', tip: 'Đánh vào là nổ, dụ địch lại gần', col: 0xff7a1a }),
  f('Cây Bắt Mồi', 30, 120, 1.1, { fx: 'trap', min: 60, tip: 'Trói con nào đi ngang, con to ăn được', col: 0xd02848 }), f('Hoa Nguyên Tố', 4, 120, .9, { fx: 'dual', dur: 45, tip: 'Thêm một hệ nữa trong 45 giây', col: 0xffffff }),
  f('Cây Trường Sinh', 0, 200, 1.3, { fx: 'grow', tip: 'Lớn vọt lên một đoạn', col: 0xffd24a }),
];
export function plant(t, seed = 5) {
  const R = rng(seed), trees = [], food = [], ok = (x, z, lo, sl) => t.height(x, z) > lo && t.slope(x, z) < sl;
  for (let k = 0; k < 16000 && trees.length < 5200; k++) {
    const x = (R() * 2 - 1) * 560, z = (R() * 2 - 1) * 560, q = R(), s = R(), rot = R() * 6.283, v = R(), b = biome(x, z); if (!ok(x, z, .7, .75)) continue; const h = t.height(x, z); let ty;
    if (q > .93) ty = TREE.rock; else if (b.ash > .5) { if (q < .1) ty = TREE.log; else continue; }
    else if (b.dry > .5) { if (q < .1) ty = TREE.araucaria; else if (q < .28) ty = TREE.cycad; else if (q < .4) ty = TREE.palm; else continue; }
    else if (b.wet > .45) { if (q < .3) ty = TREE.treefern; else if (q < .5) ty = TREE.calamite; else if (q < .6) ty = TREE.scaletree; else if (q < .65) ty = TREE.log; else if (q < .76) ty = TREE.palm; else continue; }
    else if (b.forest > q * .95) ty = q < .26 ? TREE.redwood : q < .42 ? TREE.araucaria : q < .5 ? TREE.scaletree : q < .68 ? TREE.treefern : q < .78 ? TREE.ginkgo : q < .82 ? TREE.log : q < .9 ? TREE.calamite : TREE.cycad;
    else if (q < .05) ty = TREE.araucaria; else if (q < .09) ty = TREE.palm; else if (q < .15) ty = TREE.cycad; else if (h < 2.2 && q < .5) ty = TREE.calamite; else continue;
    if (h < 1.2 && ty !== TREE.treefern && ty !== TREE.rock && ty !== TREE.calamite) continue;
    const sc = [.75 + s * .7, .7 + s * .75, .7 + s * .7, .7 + s * .7, .75 + s * .6, .4 + s * s * 2.4, .8 + s * .5, .7 + s * .7, .7 + s * .7, .75 + s * .6][ty], r = [.55, .75, .28, .35, .4, .95, .3, .22, .3, .5][ty] * sc; trees.push({ ty, x, z, y: h, s: sc, rot, r });
  }
  for (let k = 0; k < 26000 && food.length < 5200; k++) {
    const x = (R() * 2 - 1) * 545, z = (R() * 2 - 1) * 545, q = R(), w = R(), rot = R() * 6.283, s = .85 + R() * .4, b = biome(x, z); if (!ok(x, z, .3, .6)) continue; const h = t.height(x, z); let ty;
    if (b.ash > .5) { if (q < .12) ty = 4; else if (q < .16) ty = 13; else if (q < .19) ty = 15; else continue; }
    else if (h < 1.1) { if (q < .3) ty = 9; else if (q < .4) ty = 5; else if (q < .5) ty = 14; else continue; }
    else if (q < .4) ty = b.dry > .6 ? (w < .4 ? 1 : 0) : 0; else if (q < .56) ty = 1; else if (q < .63) ty = 2; else if (q < .73) ty = 3; else if (q < .985) ty = b.dry > .5 ? [7, 10, 13, 8, 4, 7][floor(w * 6)] : b.wet > .45 ? [14, 5, 9, 11, 8, 14][floor(w * 6)] : b.forest > .5 ? [11, 5, 12, 8, 14, 13][floor(w * 6)] : [6, 10, 12, 13, 6, 5][floor(w * 6)]; else ty = w < .72 ? 15 : 16;
    food.push({ id: food.length, ty, x, z, y: h, rot, s });
  }
  return { trees, food };
}
/** buckets for quick neighbour search */
export class Grid {
  constructor(cell = 20) { this.c = cell; this.m = new Map(); }
  key(x, z) { return (floor(x / this.c) + 500) * 1000 + floor(z / this.c) + 500; }
  add(o) { const k = this.key(o.x, o.z); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(o); }
  clear() { this.m.clear(); }
  near(x, z, r, f) { const c = this.c, i0 = floor((x - r) / c), i1 = floor((x + r) / c), j0 = floor((z - r) / c), j1 = floor((z + r) / c); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = this.m.get((i + 500) * 1000 + j + 500); if (a) for (const o of a) f(o); } }
}
