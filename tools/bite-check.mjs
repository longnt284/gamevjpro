// How often does a bite land when a player clicks on what they SEE? node tools/bite-check.mjs
import { Terrain, plant } from '../src/world/terrain.js'; import { Sim, frontOf, radiusOf } from '../src/sim.js'; import { SPECIES } from '../src/data.js';
const T = new Terrain(), P = plant(T), wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
function trial(me, foe, delay, ping, seed) {
  const s = new Sim(T, P), p = s.join('a', { name: 'A', diet: 'meat', state: { x: 20, z: 200, sp: me, g: .5 } }), e = p.e; s.populate = () => {}; e.shield = 0; const o = s.make(foe, 26, 206, .5, { yaw: seed }); s.mind = () => {}; o.max = 1e9; o.hp = 1e9;
  let clicks = 0, hits = 0, cd = 0, q = [], face = null, faceT = 0; const seen = []; let yaw = 0; const S = SPECIES[me], O = SPECIES[foe]; const drain = () => { let h = 0; for (const v of s.drain()) if (v[0] === 'hit' && v[1] === o.id) h++; return h; };
  s.act = (b, dt) => { b.yaw = wrap(b.yaw + Math.sin(s.time * 2.1 + seed * 7) * 1.6 * dt); const d = Math.hypot(b.x - e.x, b.z - e.z); if (d > 30) b.yaw = Math.atan2(e.x - b.x, e.z - b.z); b.v = O.run * .8; b.x += Math.sin(b.yaw) * b.v * dt; b.z += Math.cos(b.yaw) * b.v * dt; };
  for (let i = 0; i < 20 * 25; i++) {
    const dt = .05; seen.push([s.time, o.x, o.z, o.yaw]); let V = seen[0]; for (const v of seen) if (v[0] <= s.time - delay) V = v; if (seen.length > 30) seen.shift();
    // the player runs at what is on screen and clicks when it looks in reach
    const dx = V[1] - e.x, dz = V[2] - e.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), L = S.len * e.k, rate = (faceT > 0 ? 9 : 5.4) / (1 + L * .13); faceT -= dt; yaw = wrap(yaw + Math.max(-rate * dt, Math.min(rate * dt, wrap(a - yaw)))); const sp = d > frontOf(me, e.k) * .9 ? S.run : S.run * .3; e.yaw = yaw; e.x += Math.sin(yaw) * sp * dt; e.z += Math.cos(yaw) * sp * dt; cd -= dt;
    if (cd <= 0 && d - radiusOf(foe, o.k) < frontOf(me, e.k) + L * .32 + 1.6 && Math.abs(wrap(a - yaw)) < 1.1) { cd = .5 + .012 * S.len; faceT = .34; clicks++; q.push([s.time + .13 + ping, { t: 'bite', id: o.id, w: s.time - delay, yaw: a }]); }
    while (q.length && q[0][0] <= s.time) s.input('a', q.shift()[1]); s.step(dt); hits += drain();
  } return [clicks, hits];
}
let all = [0, 0]; for (const [name, delay, ping] of [['giữ phòng', .17, 0], ['khách 80 ms', .3, .08]]) for (const [m, f] of [['raptor', 'raptor'], ['raptor', 'galli'], ['compy', 'compy'], ['carno', 'allo'], ['rex', 'trike'], ['rex', 'allo']]) { let c = 0, h = 0; for (let k = 0; k < 6; k++) { const r = trial(m, f, delay, ping, k); c += r[0]; h += r[1]; } console.log(name.padEnd(12), m.padEnd(7), f.padEnd(7), `${h}/${c}`, Math.round(100 * h / Math.max(1, c)) + '%'); all[0] += c; all[1] += h; }
console.log('tổng', Math.round(100 * all[1] / all[0]) + '%');
