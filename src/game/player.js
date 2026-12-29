// Local movement: instant response here, checked loosely by the host.
import { SPECIES } from '../data.js'; import { F, radiusOf, frontOf } from '../sim.js'; import { Grid, clamp } from '../world/terrain.js';
const { sin, cos, atan2, hypot, max, min, abs, PI, exp } = Math; export const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
export class Mover {
  constructor(T, plants) { this.T = T; this.trees = new Grid(16); for (const t of plants.trees) if (t.r > .22) this.trees.add(t); this.reset(0, 0, 0); }
  reset(x, z, yaw) { this.x = x; this.z = z; this.y = 0; this.vy = 0; this.yaw = yaw; this.v = 0; this.st = 100; this.kx = this.kz = 0; this.air = false; this.f = 0; this.boost = 0; this.rush = 0; this.turn = 0; this.face = null; this.landed = 0; this.moves = []; this.lunge = 0; this.lv = 0; this.glide = 0; }
  /** the parts of a skill that move the body run here, so they feel instant */
  skill(sk, yaw) { if (this.st < sk.st) return false; this.st -= sk.st; for (const o of sk.ops) if (o.op === 'rush') this.moves.push({ t: o.t, o }); if (yaw !== undefined) { this.yaw = yaw; } this.start(0); return true; }
  start(dt) { this.moves = this.moves.filter((m) => { if ((m.t -= dt) > 0) return true; const o = m.o; this.rush = o.dur; this.rk = o.sp; this.glide = o.glide || 0; this.roll = o.roll ? o.dur : 0; if (o.vy) { this.vy = o.vy; this.air = true; } return false; }); }
  stop() { this.rush = 0; this.moves = []; this.roll = 0; this.v *= .3; }
  lift(v) { this.vy = v; this.air = true; }
  update(dt, sp, k, g, inp, me, others) {
    const S = SPECIES[sp], L = S.len * k, H = this.T.height(this.x, this.z), stunned = me.st > 0, floatY = -L * .085, deep = H < floatY; let want = 0, ty = this.yaw; const run = S.run * (.86 + .14 * g) * (me.ms ?? 1); this.start(dt); if (this.roll > 0) this.roll -= dt;
    this.f = 0; const mv = hypot(inp.x, inp.y); let sprint = inp.run && this.st > 0 && !this.wind; if (this.st <= 0) this.wind = true; if (this.st > 22) this.wind = false;
    if (mv > .1 && !stunned) { ty = inp.cam + atan2(inp.x, inp.y); want = run * (inp.crouch ? .24 : sprint ? 1 : .52) * min(1, mv); } if (deep) want *= sp === 'spino' ? 1 : .62;
    if (this.rush > 0) { this.rush -= dt; want = S.run * this.rk; ty = this.yaw + clamp(wrap(inp.cam - this.yaw), -.7 * dt, .7 * dt); this.yaw = ty; }
    if (this.face !== null) { this.faceT -= dt; if (this.faceT <= 0) this.face = null; else { ty = this.face; } } const moving = want > .1; if (moving && want > run * .8 && !this.rush) this.st = max(0, this.st - dt * (100 / 11)); else this.st = min(100, this.st + dt * (moving ? 9 : 17) * (me.hu > 5 ? 1 : .4)); this.f |= inp.crouch ? F.crouch : 0; if (this.wind) this.f |= F.tired;
    const rate = (this.face !== null ? 16 : 5.8) / (1 + L * .13), dy = clamp(wrap(ty - this.yaw), -rate * dt, rate * dt); if ((moving || this.face !== null) && !stunned) this.yaw = wrap(this.yaw + dy); this.turn += (clamp(dy / dt / 2, -1, 1) - this.turn) * min(1, dt * 7); const off = abs(wrap(ty - this.yaw)); if (off > 1) want *= clamp(1.5 - off * .5, .12, 1);
    const acc = (S.tier < 3 ? 26 : 13) * (this.rush > 0 ? 3 : 1); this.v += clamp(want - this.v, -acc * 1.5 * dt, acc * dt);
    // slope: slower uphill, no walking up cliffs
    const s = sin(this.yaw), c = cos(this.yaw), e = max(.8, L * .16), rise = (this.T.height(this.x + s * e, this.z + c * e) - H) / e; let f = this.air ? 1 : clamp(1 - max(0, rise - .12) * .85, 0, 1); if (rise > 1.25 && !this.air && H > 0) f = 0; let lx = 0; if (this.lunge > 0) { this.lunge -= dt; lx = this.lv; } let nx = this.x + (s * (this.v * f + lx) + this.kx) * dt, nz = this.z + (c * (this.v * f + lx) + this.kz) * dt; const kd = exp(-5 * dt); this.kx *= kd; this.kz *= kd;
    const r = radiusOf(sp, k); this.trees.near(nx, nz, 6, (t) => { if (t.r < r * .42) return; const d = hypot(nx - t.x, nz - t.z), m = t.r + r * .7; if (d < m && d > .001 && this.y < 3) { nx += ((nx - t.x) / d) * (m - d); nz += ((nz - t.z) / d) * (m - d); } });
    for (const o of others) { if (o.k3 < (me.kg || 1) * .3 || o.hp <= 0) continue; const os = sin(o.yaw), oc = cos(o.yaw), OL = SPECIES[o.sp].len * o.k, dx = nx - o.x, dz = nz - o.z, t = clamp(dx * os + dz * oc, -.22 * OL, .3 * OL), qx = dx - os * t, qz = dz - oc * t, d = hypot(qx, qz), m = (radiusOf(o.sp, o.k) + r) * .72; if (d < m && d > .001) { nx += (qx / d) * (m - d) * .35; nz += (qz / d) * (m - d) * .35; } }
    nx = clamp(nx, -540, 540); nz = clamp(nz, -540, 540); if (this.T.height(nx, nz) < -11 && this.T.height(nx, nz) < H) { nx = this.x; nz = this.z; } this.x = nx; this.z = nz; const h2 = this.T.height(nx, nz);
    if (inp.jump && !this.air && S.tier <= 2 && this.st > 10 && !stunned && !deep) { this.vy = S.tier === 1 ? 5.6 : 6.6; this.air = true; this.st -= 8; this.jumped = true; }
    if (this.air) { this.vy -= (this.glide && this.vy < 0 ? 4 : 15) * dt; this.y += this.vy * dt - (h2 - H); if (this.y <= 0) { this.y = 0; this.air = false; this.glide = 0; this.landed = 1; } else this.f |= F.air; } else if (h2 < floatY) { const tY = floatY - h2; this.y += (tY - this.y) * min(1, dt * 6); this.f |= F.swim; } else this.y = max(0, this.y - dt * 6);
    // drinking: stand still with the snout over shallow water
    const q = frontOf(sp, k); this.canDrink = this.T.height(nx + s * q, nz + c * q) < .3 && !(this.f & F.swim); if (this.canDrink && this.v < .6 && !moving) this.f |= F.graze; this.slope = clamp(rise, -.5, .5);
  }
  msg(n) { const q = (v, p) => Math.round(v * p) / p; return { t: 'm', n, d: [q(this.x, 100), q(this.z, 100), q(this.y, 50), q(this.yaw, 500), q(this.v, 20), this.f] }; }
}
