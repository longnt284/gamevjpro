// Turns snapshots into animals on screen.
import * as THREE from 'three'; import { DinoModel, loadModel } from '../dino/model.js'; import { Gait } from '../dino/gait.js'; import { IDS, SPECIES, SWALLOW, kgOf } from '../data.js'; import { F } from '../sim.js'; import { wrap } from './player.js'; import { DUST, SPLASH } from '../fx.js';
const { sin, cos, max, min, hypot, abs, exp } = Math;
export class Views {
  constructor(scene, T, fx, snd) { this.scene = scene; this.T = T; this.fx = fx; this.snd = snd; this.m = new Map(); this.off = null; this.list = []; this.me = 0; this.defs = new Map(); }
  async preload(cb) { let n = 0; await Promise.all(IDS.map(async (id) => { this.defs.set(id, await loadModel(id)); cb?.(++n / IDS.length); })); }
  clear() { for (const v of this.m.values()) this.kill(v); this.m.clear(); this.list = []; this.off = null; this.lastT = 0; }
  kill(v) { if (v.o) { this.scene.remove(v.o); v.o.free(); v.o = null; } }
  body(v, sp, coat) { this.kill(v); v.o = new DinoModel(this.defs.get(sp), coat); v.gait = new Gait(v.o); v.sp = sp; v.coat = coat; this.scene.add(v.o); v.o.setLod(2); }
  snapshot(s) {
    const now = performance.now() / 1000; const o = now - s.w; if (this.off === null || abs(o - this.off) > 1) this.off = o; else this.off += (min(o, this.off + .05) - this.off) * .1; if (s.w <= this.lastT) return; const gap = s.w - (this.lastT || s.w - .1); this.gap = (this.gap || .1) * .9 + min(.3, gap) * .1; this.lastT = s.w; this.me = s.me.id;
    for (const [id, si, coat, x, z, y, yaw, vv, k, hp, f] of s.e) { const sp = IDS[si]; let v = this.m.get(id); if (!v) { v = { id, b: [], x: x / 20, z: z / 20, y: y / 20, yaw: yaw / 100, v: 0, born: now, a: 0 }; this.m.set(id, v); } if (v.sp !== sp || v.coat !== coat) this.body(v, sp, coat); v.k = v.k ? v.k : k / 1000; v.kt = k / 1000; v.hp = hp; v.f = f; v.seen = now; v.b.push([s.w, x / 20, z / 20, y / 20, yaw / 100, vv / 20]); if (v.b.length > 8) v.b.shift(); }
    for (const [id, v] of this.m) if (now - v.seen > (id === this.me ? 3 : .35)) { this.kill(v); this.m.delete(id); } this.list = [...this.m.values()];
  }
  relation(kg, v) { return v.k3 * SWALLOW <= kg ? 'g' : v.k3 >= kg * SWALLOW && (SPECIES[v.sp].diet === 'meat' || v.f & F.player) ? 'r' : v.k3 > kg * 2 && SPECIES[v.sp].diet === 'meat' ? 'r' : 'y'; }
  act(id, kind) { const v = this.m.get(id); v?.gait?.play(kind); return v; }
  update(dt, cam, mv, meS, focusLen) {
    const now = performance.now() / 1000, t = now - (this.off ?? 0) - max(.07, this.gap * 1.45); this.frame = (this.frame || 0) + 1; let shake = 0;
    for (const v of this.list) {
      if (!v.o) continue; const mine = v.id === this.me && meS && !meS.dd; let turn = 0, vy = 0;
      if (mine) { v.x = mv.x; v.z = mv.z; v.y = mv.y; v.yaw = mv.yaw; v.v = mv.v; turn = mv.turn; v.f = mv.f | F.player | (meS.st > 0 ? F.stun : 0); }
      else { const b = v.b; let i = b.length - 1; while (i > 0 && b[i - 1][0] > t) i--; const B = b[i], A = b[max(0, i - 1)], k = B[0] > A[0] ? max(0, min(1.25, (t - A[0]) / (B[0] - A[0]))) : 1; const x = A[1] + (B[1] - A[1]) * k, z = A[2] + (B[2] - A[2]) * k, q = 1 - exp(-18 * dt); if (hypot(x - v.x, z - v.z) > 12) { v.x = x; v.z = z; } v.x += (x - v.x) * q; v.z += (z - v.z) * q; v.y += (A[3] + (B[3] - A[3]) * k - v.y) * q; const ny = A[4] + wrap(B[4] - A[4]) * k, dy = wrap(ny - v.yaw) * q; v.yaw = wrap(v.yaw + dy); turn = max(-1, min(1, dy / dt / 2)); v.v += (B[5] - v.v) * q; }
      v.k += (v.kt - v.k) * (1 - exp(-3 * dt)); v.k3 = kgOf(v.sp, v.kt); const S = SPECIES[v.sp], L = S.len * v.k, o = v.o, dead = v.hp <= 0, gy = this.T.height(v.x, v.z), d = hypot(v.x - cam.x, gy - cam.y, v.z - cam.z); v.d = d; v.gy = gy + v.y;
      const born = min(1, (now - v.born) * 2.5); let sink = 0; if (v.gulp) { v.gulp -= dt * 3.2; o.scale.setScalar(v.k * max(.02, v.gulp)); } else o.scale.setScalar(v.k * (mine ? 1 : .3 + .7 * born)); if (dead) sink = max(0, .35 - -v.hp / 100) * L * .16;
      o.position.set(v.x, gy + v.y - sink, v.z); o.rotation.set(0, v.yaw, 0, 'YXZ'); const vis = d < 260 + L * 14 || mine; o.visible = vis; if (!vis) continue; o.setLod(mine || d < L * 4 + 7 ? 0 : d < L * 11 + 16 ? 1 : 2); const shadow = d < focusLen * 9 + 45; o.meshes[o.lod].castShadow = shadow;
      // tilt with the ground
      const e = L * .2, s = sin(v.yaw), c = cos(v.yaw), sl = v.f & (F.air | F.swim) ? 0 : (this.T.height(v.x + s * e, v.z + c * e) - this.T.height(v.x - s * e, v.z - c * e)) / (2 * e), rl = v.f & (F.air | F.swim) || S.tier < 2 ? 0 : (this.T.height(v.x + c * e * .5, v.z - s * e * .5) - this.T.height(v.x - c * e * .5, v.z + s * e * .5)) / e; v.sl = (v.sl || 0) + (max(-.6, min(.6, sl)) - (v.sl || 0)) * min(1, dt * 6); v.rl = (v.rl || 0) + (max(-.3, min(.3, rl)) - (v.rl || 0)) * min(1, dt * 5); o.rotation.x = -v.sl * (dead ? 1 : .8) + (v.f & F.air ? -.12 : 0); o.rotation.z = v.rl * .6;
      o.hurt = max(0, o.hurt - dt * 4); o.mine = mine ? .16 + .5 / (1 + L * L) : 0; v.a += dt; const every = o.lod === 2 ? (d > 140 ? 4 : 2) : 1; if (this.frame % every === v.id % every || mine) {
        const crouch = v.f & F.crouch; v.gait.update(min(.1, v.a), { speed: dead ? 0 : v.v / v.k, turn, look: mine ? mv.look : 0, pitch: mine ? mv.pitch : 0, crouch, dead, graze: v.f & F.graze && !dead, swim: v.f & F.swim ? 1 : 0, air: v.f & F.air ? 1 : 0, tired: v.f & F.tired }); v.a = 0;
        if (v.f & F.stun && !dead) o.rotation.z += sin(now * 9) * .06;
        if (v.gait.step && d < 90) { const w = v.gait.step * min(1, L / 13) ** 1.6, p = this.pan(v, cam); if (L > 1.4) this.snd.step(v.k3, min(.6, (w * 1.3 + .06) * min(1, (4 + L * 2) / d)), p); if (L > 6) shake = max(shake, w * min(1, 10 / d) * (mine ? .25 : 1)); if (d < 60 && L > 2) { if (gy < .15) this.fx.burst(3, v.x, max(.05, gy), v.z, { ...SPLASH, s: L * .02, j: L * .06 }); else if (v.v > S.run * .4) this.fx.burst(2, v.x, gy + .1, v.z, { ...DUST, s: L * .06, j: L * .06, a: .22 }); } }
      }
    }
    return shake;
  }
  pan(v, cam) { return (cos(this.cy || 0) * (cam.x - v.x) - sin(this.cy || 0) * (cam.z - v.z)) / max(6, v.d || 10); }
}
