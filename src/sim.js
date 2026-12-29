// The authoritative world. Runs on whoever hosts the room (or alone, for solo play). No rendering, no DOM.
import { SPECIES, IDS, SKILLS, NEED, APEX, SWALLOW, scaleOf, kgOf, hpOf, dmgOf, meatOf, starter } from './data.js';
import { Grid, FOOD, clamp } from './world/terrain.js';
import { weatherAt, dayTime, daylight } from './world/clock.js';
const { sin, cos, atan2, hypot, min, max, abs, PI, random, floor } = Math;
export const F = { crouch: 1, swim: 2, air: 4, dead: 8, graze: 16, player: 32, tired: 64, stun: 128, slow: 256, angry: 512 };
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const rnd = (a, b) => a + random() * (b - a), pickOf = (a) => a[floor(random() * a.length)];
// rough body shape as fractions of length: tail half, front, radius
const FRONT = {}, BACK = {}, RAD = {};
for (const id of IDS) { const q = { trike: [.42, .3, .15], anky: [.36, .3, .17], stego: [.36, .3, .1], brachio: [.42, .25, .075], para: [.4, .3, .08], lizard: [.4, .3, .14], mammal: [.38, .3, .16] }[id] || [.4, .22, .075]; FRONT[id] = q[0]; BACK[id] = q[1]; RAD[id] = q[2]; }
export const radiusOf = (sp, k) => RAD[sp] * SPECIES[sp].len * k, frontOf = (sp, k) => FRONT[sp] * SPECIES[sp].len * k;

export class Sim {
  constructor(terrain, plants, t0 = 0) {
    this.T = terrain; this.time = t0; this.ents = new Map(); this.players = new Map(); this.nid = 1; this.grid = new Grid(24); this.events = []; this.shots = []; this.spawnT = 0; this.tick = 0;
    this.trees = new Grid(16); for (const t of plants.trees) if (t.r > .22) this.trees.add(t);
    this.food = plants.food; this.foodGrid = new Grid(16); for (const f of this.food) this.foodGrid.add(f); this.eaten = new Map(); // id -> time it is back
  }
  ev(...a) { this.events.push(a); }
  // ---- creatures -------------------------------------------------------
  make(sp, x, z, g = random(), o = {}) {
    const e = { id: this.nid++, sp, coat: floor(random() * 6), x, z, y: 0, yaw: rnd(-PI, PI), v: 0, g, apex: 0, f: 0, cd: 0, scd: 0, stun: 0, slow: 0, bleed: 0, buff: 0, hitT: -99, hitBy: 0, mode: 'idle', modeT: 0, tx: x, tz: z, target: 0, think: random() * .4, hunger: rnd(20, 90), st: 100, kx: 0, kz: 0, ...o };
    this.size(e); e.hp = e.max; this.ents.set(e.id, e); return e;
  }
  size(e) { e.k = scaleOf(e.g, e.apex); e.kg = kgOf(e.sp, e.k); const m = hpOf(e.sp, e.kg); if (e.max) e.hp *= m / e.max; e.max = m; e.dmg = dmgOf(e.sp, e.kg); e.r = radiusOf(e.sp, e.k); }
  spot(cx, cz, r0, r1, water = false) { for (let i = 0; i < 24; i++) { const a = rnd(0, 2 * PI), r = rnd(r0, r1), x = cx + sin(a) * r, z = cz + cos(a) * r; if (max(abs(x), abs(z)) < 520 && (water || this.T.height(x, z) > .6) && this.T.slope(x, z) < .7) return [x, z]; } return null; }
  // ---- players ---------------------------------------------------------
  join(pid, info) {
    const old = this.players.get(pid); if (old) return old; const st = info.state || {}, sp = SPECIES[st.sp] && SPECIES[st.sp].tier > 0 ? st.sp : starter[info.diet] || 'compy';
    let p = null; if (info.near && st.x === undefined) for (const q of this.players.values()) if (!q.dead && !p) p = this.spot(q.e.x, q.e.z, 14, 40); for (let i = 0; i < 30 && !p; i++) { const q = st.x !== undefined ? [st.x, st.z] : this.spot(...[[0, -60], [-60, 60], [150, 20], [-20, 170], [40, -40]][floor(random() * 5)], 20, 90); if (q) p = q; } p = p || [20, 160];
    const e = this.make(sp, p[0], p[1], clamp(+st.g || 0), { pid, shield: 5, f: F.player, yaw: st.yaw || 0, coat: (info.coat | 0) % 6 });
    const P = { pid, name: String(info.name || 'Vô danh').slice(0, 16), e, xp: max(0, +st.xp || 0), hunger: st.hunger ?? 80, water: st.water ?? 80, kills: st.kills | 0, age: 0, dead: 0, life: 1 + floor(random() * 1e6) /* so moves meant for an earlier world are ignored */, ready: false, line: Array.isArray(st.line) ? st.line.filter((s) => SPECIES[s]).slice(0, 4) : [sp], best: 0 };
    e.apex = SPECIES[sp].tier === 4 ? clamp(+st.apex || 0) : 0; this.size(e); e.hp = e.max * clamp(st.hp ?? 1, .1, 1); this.players.set(pid, P); this.ev('join', P.name); return P;
  }
  leave(pid) { const P = this.players.get(pid); if (!P) return; if (P.e) this.ents.delete(P.e.id); this.players.delete(pid); this.ev('left', P.name); }
  input(pid, m) {
    const P = this.players.get(pid); if (!P) return; const e = P.e;
    if (m.t === 'm') { if (P.dead || !e || m.n !== P.life) return; const [x, z, y, yaw, v, f] = m.d; if (![x, z, y, yaw, v].every(Number.isFinite)) return; const d = hypot(x - e.x, z - e.z); const lim = SPECIES[e.sp].run * 3 * max(.12, this.time - (P.mt || 0)) + 3; const c = d > lim ? lim / d : 1; e.x += (x - e.x) * c; e.z += (z - e.z) * c; e.y = clamp(y, -4, 30); e.yaw = yaw; e.v = clamp(v, -6, 40); e.f = (f & (F.crouch | F.swim | F.air | F.graze | F.tired)) | F.player; P.mt = this.time; if (e.f & F.graze) P.drink = this.time; }
    else if (P.dead) { if (m.t === 'respawn' && this.time > P.dead + 2) this.respawn(P); }
    else if (m.t === 'bite') this.bite(e, 1); else if (m.t === 'skill') this.skill(e, m.yaw); else if (m.t === 'roar') { if (e.cd < 1.2) { e.cd = max(e.cd, .6); this.ev('act', e.id, 'roar'); } }
    else if (m.t === 'evolve') this.evolve(P, m.sp);
  }
  respawn(P) {
    const prev = P.line.length > 1 ? P.line[P.line.length - 2] : P.line[0]; if (P.line.length > 1) P.line.pop(); const g = P.line.length > 1 || prev !== starter.meat && prev !== starter.plant ? .5 : .25;
    const p = this.spot(P.e.x, P.e.z, 90, 260) || [20, 160], coat = P.e.coat; this.ents.delete(P.e.id); P.e = this.make(prev, p[0], p[1], g, { pid: P.pid, shield: 5, f: F.player, coat }); P.dead = 0; P.hunger = P.water = 75; P.age = 0; P.ready = false; P.life = (P.life || 0) + 1;
  }
  evolve(P, sp) { const e = P.e, S = SPECIES[e.sp]; if (!P.ready || !S.next.includes(sp)) return; e.sp = sp; e.g = 0; e.max = 0; this.size(e); e.hp = e.max; P.ready = false; P.line.push(sp); P.hunger = max(P.hunger, 70); this.ev('evolve', e.id, P.name, sp); }
  feed(e, val, kind) {
    if (!e.pid) { e.hunger = min(100, e.hunger + 45); e.hp = min(e.max, e.hp + e.max * .1); return; }
    const P = this.players.get(e.pid), S = SPECIES[e.sp], mul = kind === 'plant' ? (S.diet === 'plant' ? [1, 1, 1.3, 1.7, 4][S.tier] : .4) : S.diet === 'meat' ? 1 : .35; val *= mul; const need = NEED[S.tier];
    P.xp += val; P.hunger = min(100, P.hunger + (650 * val) / need); e.hp = min(e.max, e.hp + e.max * min(.12, (1.2 * val) / need)); if (kind === 'meat') P.water = min(100, P.water + (160 * val) / need);
    if (e.g < 1) { e.g = min(1, e.g + val / need); if (e.g >= 1 && S.next.length) P.ready = true; } else if (S.tier === 4) e.apex = min(1, e.apex + val / APEX); this.size(e); this.ev('eat', e.id, kind, +val.toFixed(1));
  }
  // ---- fighting --------------------------------------------------------
  mouth(e, extra = 0) { const d = FRONT[e.sp] * SPECIES[e.sp].len * e.k + extra; return [e.x + sin(e.yaw) * d, e.z + cos(e.yaw) * d]; }
  /** distance from a point to the body of o */
  gap(px, pz, o) { const L = SPECIES[o.sp].len * o.k, s = sin(o.yaw), c = cos(o.yaw), dx = px - o.x, dz = pz - o.z, t = clamp(dx * s + dz * c, -BACK[o.sp] * L, FRONT[o.sp] * L); return hypot(dx - s * t, dz - c * t) - o.r; }
  bite(e, mul = 1, quiet) {
    e.shield = 0;
    if (!quiet) { if (e.cd > 0 || e.stun > 0) return false; e.cd = e.pid ? .5 + .012 * SPECIES[e.sp].len : rnd(1.1, 1.6); this.ev('act', e.id, 'bite'); }
    const L = SPECIES[e.sp].len * e.k, [mx, mz] = this.mouth(e, -L * .06), reach = .13 * L + .35; let best = null, bd = 1e9;
    this.grid.near(mx, mz, reach + 14, (o) => { if (o === e || o.hp <= 0 || o.gone) return; const d = this.gap(mx, mz, o); if (d < reach + (o.kg < e.kg * .1 ? .35 : 0) && d < bd) { bd = d; best = o; } });
    if (best) { this.damage(best, e.dmg * mul * (e.buff > 0 ? 1.35 : 1) * (e.pid ? 1 : best.pid ? .6 : .9), e, 'bite'); return true; }
    if (!e.pid && SPECIES[e.sp].diet === 'plant') return false;
    let c = null; bd = 1e9; this.grid.near(mx, mz, reach + 10, (o) => { if (o.hp > 0 || o.gone || o.meat <= 0) return; const d = this.gap(mx, mz, o); if (d < reach + .5 && d < bd) { bd = d; c = o; } });
    if (c) { const q = min(c.meat, max(c.meat0 * .12, meatOf(e.kg) * .3)); c.meat -= q; if (c.meat <= .01) { c.gone = true; c.rot = min(c.rot, .1); } this.feed(e, q, 'meat'); return true; }
    let p = null; bd = 1e9; this.foodGrid.near(mx, mz, reach + 3, (f) => { if (this.eaten.has(f.id) || e.kg < FOOD[f.ty].min) return; const d = hypot(f.x - mx, f.z - mz) - FOOD[f.ty].r; if (d < reach && d < bd) { bd = d; p = f; } });
    if (p) { p.left = (p.left ?? 1) - clamp(.34 + (e.kg / 3000), .34, 1); const got = FOOD[p.ty].value * (p.left <= .02 ? 1 : .34); if (p.left <= .02) { p.left = 1; this.eaten.set(p.id, this.time + FOOD[p.ty].regrow); this.ev('plant', p.id, 0); } this.feed(e, got, 'plant'); return true; }
    return false;
  }
  damage(o, d, by, kind) {
    if (o.hp <= 0) return; if (o.shield > 0) return; if (by && kind === 'bite' && by.kg >= o.kg * SWALLOW) { o.hp = 0; o.gone = true; this.ev('swallow', by.id, o.id, o.x, o.z); this.kill(o, by, true); return; }
    d *= 1 - SPECIES[o.sp].armor; o.hp -= d; o.hitT = this.time; if (by) { o.hitBy = by.id; if (!o.pid && o.target !== by.id) { o.think = 0; o.provoked = by.id; } } this.ev('hit', o.id, Math.round(d), by ? by.id : 0, kind);
    if (o.hp <= 0) this.kill(o, by, false);
  }
  kill(o, by, swallowed) {
    o.hp = 0; o.f |= F.dead; o.v = 0; o.meat0 = o.meat = meatOf(o.kg); o.rot = 75; if (swallowed) { o.meat = 0; o.rot = .1; if (by) this.feed(by, o.meat0, 'meat'); }
    const K = by && by.pid && this.players.get(by.pid); if (K) { K.kills++; } if (by) this.ev('kill', by.id, o.id, K ? K.name : '', o.pid ? this.players.get(o.pid).name : '', o.sp, by.sp, swallowed ? 1 : 0);
    if (o.pid) { const P = this.players.get(o.pid); P.dead = this.time || .001; P.by = K ? K.name : by ? SPECIES[by.sp].name : ''; }
  }
  push(o, x, z, f) { const d = hypot(o.x - x, o.z - z) || 1, m = f; o.kx += ((o.x - x) / d) * m; o.kz += ((o.z - z) / d) * m; if (o.pid) this.ev('push', o.pid, +(((o.x - x) / d) * m).toFixed(2), +(((o.z - z) / d) * m).toFixed(2)); }
  area(e, x, z, r, mul, stun, kb) { this.grid.near(x, z, r + 14, (o) => { if (o === e || o.hp <= 0) return; if (this.gap(x, z, o) < r) { this.damage(o, e.dmg * mul * (e.pid || !o.pid ? 1 : .6), e, 'area'); const w = min(1.6, e.kg / o.kg); if (o.hp > 0) { if (stun && w > .25) o.stun = max(o.stun, stun); this.push(o, x, z, kb * min(1, w)); } } }); }
  skill(e, yaw) {
    const k = SPECIES[e.sp].skill, S = SKILLS[k]; if (!S || e.scd > 0 || e.stun > 0 || e.hp <= 0) return; e.scd = S.cd * (e.pid ? .95 : 1.8); if (Number.isFinite(yaw)) e.yaw = yaw; const L = SPECIES[e.sp].len * e.k;
    const act = { dash: 'leap', pounce: 'leap', spit: 'spit', charge: 'headbutt', frenzy: 'bite', call: 'roar', sweep: 'tail', smash: 'tail', terror: 'roar', stomp: 'slam' }[k]; this.ev('act', e.id, act, k);
    if (k === 'dash') { e.boost = 1; } else if (k === 'pounce') { e.rush = { t: .75, mul: 1.5, bleed: 5, sp: 2 }; } else if (k === 'charge') { e.rush = { t: 1.25, mul: 1.9, stun: 1, kb: 11, sp: 1.75 }; }
    else if (k === 'spit') { const [x, z] = this.mouth(e); this.shots.push({ id: this.nid++, x, z, y: this.T.height(e.x, e.z) + e.y + L * .3, vx: sin(e.yaw) * 26, vz: cos(e.yaw) * 26, vy: 1.5, by: e, t: 1.4 }); this.ev('spit', e.id, +e.yaw.toFixed(2)); }
    else if (k === 'frenzy') e.combo = [.12, .36, .6]; else if (k === 'sweep') e.later = { t: .22, fn: () => this.area(e, e.x, e.z, L * .5, 1.25, 0, 9) };
    else if (k === 'smash') e.later = { t: .24, fn: () => this.area(e, e.x - sin(e.yaw) * L * .25, e.z - cos(e.yaw) * L * .25, L * .5, 1.8, 1.4, 10) };
    else if (k === 'stomp') e.later = { t: .34, fn: () => this.area(e, e.x + sin(e.yaw) * L * .22, e.z + cos(e.yaw) * L * .22, 8 * e.k, 1.5, 1.2, 7) };
    else if (k === 'call') { this.grid.near(e.x, e.z, 45, (o) => { if (o.hp > 0 && (o === e || (o.pid && SPECIES[o.sp].diet === 'plant') || (!o.pid && o.sp === e.sp)) && hypot(o.x - e.x, o.z - e.z) < 45) { o.hp = min(o.max, o.hp + o.max * .2); this.ev('heal', o.id); } }); }
    else if (k === 'terror') { e.buff = 6; this.grid.near(e.x, e.z, 48, (o) => { if (o === e || o.hp <= 0 || o.kg > e.kg * .9 || hypot(o.x - e.x, o.z - e.z) > 48) return; if (o.pid) o.slow = 2.5; else { this.flee(o, e, 6); } }); }
  }
  // ---- minds -----------------------------------------------------------
  flee(e, from, t) { e.mode = 'flee'; e.modeT = t; e.target = from.id; }
  go(e, m, t, x, z) { e.mode = m; e.modeT = t; if (x !== undefined) { e.tx = x; e.tz = z; } }
  mind(e) {
    const S = SPECIES[e.sp], small = S.tier === 0, sense = (small ? 11 : 20 + S.len * 2.2) * this.vision; let threat = null, td = 1e9, prey = null, pv = 0;
    const hungry = e.hunger < 72 || e.angry;
    this.grid.near(e.x, e.z, sense * 1.25, (o) => {
      if (o === e || o.hp <= 0 || o.gone) return; let d = hypot(o.x - e.x, o.z - e.z); if (d > sense * 1.25) return; const hide = o.f & F.crouch ? .4 : 1; const seen = d < sense * hide; if (!seen) return;
      const D = SPECIES[o.sp].diet === 'meat' || o.pid; if (D && o.kg > e.kg * 1.6 && o.sp !== e.sp) { const w = d * (o.v > 1 ? .8 : 1.2); if (d < sense * (small ? 1 : .62) && w < td) { td = w; threat = o; } }
      else if (S.diet === 'meat' && hungry && o.sp !== e.sp && o.kg < e.kg * (o.pid ? 1.35 : .8) && o.kg > e.kg * .012) { if (o.pid && (o.age0 ?? 99) < 0) return; const w = (Math.pow(o.kg, .3) * (o.pid ? 1.15 : 1)) / (6 + d); if (w > pv) { pv = w; prey = o; } }
    });
    if (e.provoked) { const a = this.ents.get(e.provoked); e.provoked = 0; if (a && a.hp > 0) { const brave = !small && (S.tier >= 3 || S.diet === 'meat') && a.kg < e.kg * 2.4 && e.hp > e.max * .22; if (brave) { e.mode = 'hunt'; e.target = a.id; e.modeT = 14; e.angry = 1; } else this.flee(e, a, 7); this.grid.near(e.x, e.z, 28, (o) => { if (o !== e && !o.pid && o.sp === e.sp && o.hp > 0 && o.mode !== 'hunt' && o.mode !== 'flee') { if (brave && S.diet === 'plant') { o.mode = 'hunt'; o.target = a.id; o.modeT = 9; } else this.flee(o, a, 5); } }); return; } }
    if (e.mode === 'flee' && e.modeT > 0) return; if (e.mode === 'hunt' && e.modeT > 0) { const o = this.ents.get(e.target); if (o && o.hp > 0 && hypot(o.x - e.x, o.z - e.z) < sense * 1.7) { if (e.hp > e.max * .2) return; this.flee(e, o, 8); return; } e.mode = 'idle'; e.modeT = 1; e.angry = 0; }
    if (threat) { this.flee(e, threat, rnd(3, 5)); return; } if (prey && random() < .75) { e.mode = 'hunt'; e.target = prey.id; e.modeT = rnd(8, 14); return; }
    if (e.modeT > 0) return; const q = random(); e.angry = 0;
    if (S.diet === 'plant' && q < .5) { let f = null, fd = 40; this.foodGrid.near(e.x, e.z, 34, (o) => { const d = hypot(o.x - e.x, o.z - e.z); if (!this.eaten.has(o.id) && d < fd && d > 3) { fd = d; f = o; } }); if (f) return this.go(e, 'graze', rnd(8, 15), f.x, f.z); }
    if (S.diet === 'meat' && hungry) { let c = null, cd = 60; this.grid.near(e.x, e.z, 50, (o) => { if (o.hp <= 0 && !o.gone && o.meat > 0) { const d = hypot(o.x - e.x, o.z - e.z); if (d < cd) { cd = d; c = o; } } }); if (c) return this.go(e, 'scavenge', 14, c.x, c.z); }
    if (q < .62 || small) { let cx = e.x, cz = e.z; const h = e.herd && this.ents.get(e.herd); if (h && h !== e) { cx = h.x; cz = h.z; } const p = this.spot(cx, cz, 5, small ? 14 : 45); if (p) return this.go(e, 'walk', rnd(5, 12), p[0], p[1]); } this.go(e, 'idle', rnd(2, 6));
  }
  act(e, dt) {
    const S = SPECIES[e.sp]; let want = 0, ty = e.yaw; e.f &= F.player | F.dead; const far = (x, z) => hypot(x - e.x, z - e.z), dir = (x, z) => atan2(x - e.x, z - e.z); const run = S.run * (S.tier === 0 ? .82 : .93) * (.82 + .18 * e.g);
    if (e.mode === 'flee') { const o = this.ents.get(e.target); if (o) { const d = far(o.x, o.z); ty = dir(o.x, o.z) + PI + sin(this.time * 1.3 + e.id) * .5; want = run * (e.st > 0 ? 1 : .7); if (d > 60) e.modeT = 0; } else e.modeT = 0; }
    else if (e.mode === 'hunt') {
      const o = this.ents.get(e.target); if (!o || o.hp <= 0) { e.modeT = 0; e.angry = 0; if (o && o.hp <= 0 && !o.gone && S.diet === 'meat') this.go(e, 'scavenge', 14, o.x, o.z); } else {
        const [mx, mz] = this.mouth(e, 0), g = this.gap(mx, mz, o), L = S.len * e.k, d = far(o.x, o.z); ty = dir(o.x + sin(o.yaw) * o.v * .25, o.z + cos(o.yaw) * o.v * .25); want = g > L * .1 ? run * (e.st > 5 ? 1 : .62) : g > 0 ? run * .3 : 0; const face = abs(wrap(ty - e.yaw)); e.f |= F.angry;
        if (g < L * .1 + .25 && face < .7) { if (e.cd <= 0) this.bite(e); } if (e.scd <= 0 && S.skill && e.stun <= 0) { const k = S.skill; if ((k === 'pounce' && d < 9 && d > 4 && face < .3) || (k === 'charge' && d < 16 && d > L && face < .25) || (k === 'spit' && d < 18 && face < .2) || (k === 'frenzy' && g < L * .1 && face < .6) || ((k === 'sweep' || k === 'smash' || k === 'stomp') && d < L * .6) || (k === 'terror' && d < 30 && random() < .02) || (k === 'call' && e.hp < e.max * .6)) this.skill(e); }
      }
    } else if (e.mode === 'graze' || e.mode === 'scavenge' || e.mode === 'walk') {
      const front = FRONT[e.sp] * S.len * e.k, d = far(e.tx, e.tz), stop = e.mode === 'walk' ? 1.5 : front + .3; ty = dir(e.tx, e.tz); if (d > stop) want = (e.mode === 'scavenge' ? .55 : .24) * S.run; else if (e.mode === 'walk') e.modeT = 0; else { e.f |= F.graze; if (e.mode === 'scavenge' && e.cd <= 0) { if (!this.bite(e)) e.modeT = 0; } e.hunger = min(100, e.hunger + dt * 5); }
    }
    if (e.stun > 0) want = 0; if (e.slow > 0) want *= .5; if (e.boost > 0) want *= 1.6; e.st = clamp(e.st + (want > S.run * .6 ? -5 : 7) * dt, 0, 100); if (e.rush) { want = S.run * e.rush.sp * .8; ty = e.yaw; }
    // keep out of deep water and off cliffs
    if (want > 0) { const a = 5 + e.v * .5, H = this.T.height(e.x + sin(ty) * a, e.z + cos(ty) * a), dep = e.sp === 'spino' ? -9 : -.5 - S.len * .07; if (H < dep || max(abs(e.x), abs(e.z)) > 530) { const l = this.T.height(e.x + sin(ty + 1) * a, e.z + cos(ty + 1) * a), r = this.T.height(e.x + sin(ty - 1) * a, e.z + cos(ty - 1) * a); ty += l > r ? 1.3 : -1.3; if (e.mode === 'walk') e.modeT = 0; if (max(l, r) < dep) ty = atan2(-e.x, -e.z); } }
    const tr = (2.6 / (1 + S.len * e.k * .11)) * dt * (want > S.run * .5 ? 1.25 : 1), dy = clamp(wrap(ty - e.yaw), -tr, tr); if (want > 0 || e.mode === 'hunt') e.yaw = wrap(e.yaw + dy); const al = abs(wrap(ty - e.yaw)); if (al > 1.2) want *= .45;
    e.v += clamp(want - e.v, -14 * dt, 9 * dt * (S.tier < 2 ? 2 : 1)); this.move(e, dt);
  }
  move(e, dt) {
    const sl = this.T.height(e.x + sin(e.yaw) * 1.5, e.z + cos(e.yaw) * 1.5) - this.T.height(e.x, e.z), f = clamp(1 - max(0, sl) * .3, .25, 1); e.x += (sin(e.yaw) * e.v * f + e.kx) * dt; e.z += (cos(e.yaw) * e.v * f + e.kz) * dt; const dk = Math.exp(-5 * dt); e.kx *= dk; e.kz *= dk;
    this.trees.near(e.x, e.z, 4, (t) => { if (t.r < e.r * .32) return; const d = hypot(e.x - t.x, e.z - t.z), m = t.r + e.r * .75; if (d < m && d > .001) { e.x += ((e.x - t.x) / d) * (m - d); e.z += ((e.z - t.z) / d) * (m - d); } }); const h = this.T.height(e.x, e.z); e.y = h < -.25 * SPECIES[e.sp].len * e.k * .5 ? -h - .3 * e.k * SPECIES[e.sp].len * .3 : 0; if (e.y > 0) e.f |= F.swim;
  }
  // ---- population ------------------------------------------------------
  populate() {
    const ps = [...this.players.values()].filter((p) => !p.dead); let bots = 0; for (const e of this.ents.values()) { if (e.pid) continue; bots++; let n = 1e9; for (const p of ps) n = min(n, hypot(p.e.x - e.x, p.e.z - e.z)); if (n > 270 && ps.length) { this.ents.delete(e.id); bots--; } } const cap = 70 + 28 * min(5, ps.length); if (bots >= cap) return;
    for (const p of ps) {
      const T = SPECIES[p.e.sp].tier, c = [0, 0, 0, 0, 0]; this.grid.near(p.e.x, p.e.z, 190, (o) => { if (!o.pid && o.hp > 0 && hypot(o.x - p.e.x, o.z - p.e.z) < 190) c[SPECIES[o.sp].tier]++; });
      const quota = [[], [20, 12, 6, 3, 1], [12, 13, 11, 4, 2], [5, 9, 13, 8, 3], [3, 6, 12, 13, 7]][T]; const lack = quota.map((q, i) => q - c[i]), i = lack.indexOf(max(...lack)); if (lack[i] <= 0) continue;
      const start = p.age < 2, near = start ? (i <= T - 1 ? 14 : i === T ? 38 : 85) : i > T ? 95 : i === 0 ? 28 : 60, at = this.spot(p.e.x, p.e.z, near, start ? near + 55 : 175); if (!at) continue; const pool = IDS.filter((s) => SPECIES[s].tier === i), sp = pickOf(pool); let n = i === 0 ? 3 : SPECIES[sp].diet === 'plant' ? floor(rnd(2, 5)) : sp === 'raptor' || sp === 'compy' ? floor(rnd(2, 4)) : 1; n = min(n, lack[i]); let lead = 0;
      for (let k = 0; k < n; k++) { const q = this.spot(at[0], at[1], 0, 10); if (!q || ps.some((o) => hypot(o.e.x - q[0], o.e.z - q[1]) < near * .8)) continue; const e = this.make(sp, q[0], q[1], random() ** .8); if (!lead) lead = e.id; e.herd = lead; }
    }
  }
  step(dt) {
    this.time += dt; this.tick++; const W = weatherAt(this.time), L = daylight(dayTime(this.time)); this.vision = (.62 + .38 * L) * (1 - .35 * W.fog - .2 * W.rain); this.grid.clear(); for (const e of this.ents.values()) this.grid.add(e);
    this.spawnT -= dt; if (this.spawnT <= 0) { let boot = false; for (const p of this.players.values()) if (p.age < 2) boot = true; for (let i = 0; i < (boot ? 14 : 1); i++) { this.populate(); if (boot) { this.grid.clear(); for (const e of this.ents.values()) this.grid.add(e); } } this.spawnT = boot ? .5 : .8; }
    for (const [id, t] of this.eaten) if (t < this.time) { this.eaten.delete(id); this.ev('plant', id, 1); }
    for (const e of this.ents.values()) {
      if (e.hp <= 0) { e.rot -= dt; if (e.rot <= 0 && !e.pid) this.ents.delete(e.id); continue; }
      for (const k of ['cd', 'scd', 'stun', 'slow', 'buff', 'boost', 'modeT', 'shield']) if (e[k] > 0) e[k] = max(0, e[k] - dt); e.hunger = max(0, e.hunger - dt * .8);
      if (e.bleed > 0) { e.bleed -= dt; e.hp -= e.max * .012 * dt * 2; if (e.hp <= 0) { this.kill(e, this.ents.get(e.hitBy), false); continue; } }
      if (e.later) { e.later.t -= dt; if (e.later.t <= 0) { const f = e.later.fn; e.later = null; f(); } } if (e.combo) { e.combo = e.combo.map((t) => t - dt); if (e.combo[0] <= 0) { e.combo.shift(); this.ev('act', e.id, 'bite'); this.bite(e, .8, true); } if (!e.combo.length) e.combo = null; }
      if (e.rush) { const r = e.rush; r.t -= dt; const [mx, mz] = this.mouth(e, 0); let hit = null; this.grid.near(mx, mz, 14, (o) => { if (!hit && o !== e && o.hp > 0 && this.gap(mx, mz, o) < .1 * SPECIES[e.sp].len * e.k + .3) hit = o; }); if (hit) { const w = min(1.5, e.kg / hit.kg); if (hit.kg * SWALLOW <= e.kg && SPECIES[e.sp].diet === 'meat') this.damage(hit, 1e9, e, 'bite'); else { this.damage(hit, e.dmg * r.mul * (e.pid || !hit.pid ? 1 : .6), e, 'rush'); if (hit.hp > 0) { if (r.stun && w > .3) hit.stun = max(hit.stun, r.stun); if (r.bleed) hit.bleed = r.bleed; if (r.kb) this.push(hit, e.x, e.z, r.kb * min(1.2, w)); } } e.rush = null; e.v *= .4; if (e.pid) this.ev('stop', e.pid); } else if (r.t <= 0) e.rush = null; }
      if (!e.pid) { e.think -= dt; if (e.think <= 0) { e.think = rnd(.25, .5); this.mind(e); } this.act(e, dt); if (this.time - e.hitT > 8) e.hp = min(e.max, e.hp + e.max * .02 * dt); }
    }
    for (const s of this.shots) { s.t -= dt; s.x += s.vx * dt; s.z += s.vz * dt; s.vy -= 6 * dt; s.y += s.vy * dt; let hit = null; this.grid.near(s.x, s.z, 8, (o) => { if (!hit && o !== s.by && o.hp > 0 && this.gap(s.x, s.z, o) < .4) hit = o; }); if (hit) { this.damage(hit, s.by.dmg * .9 * (s.by.pid || !hit.pid ? 1 : .6), s.by, 'spit'); hit.slow = 3; s.t = 0; } if (s.y < this.T.height(s.x, s.z)) s.t = 0; } this.shots = this.shots.filter((s) => s.t > 0);
    for (const P of this.players.values()) {
      const e = P.e; P.age += dt; e.age0 = P.age - 20; if (P.dead) continue; const T = SPECIES[e.sp].tier; P.hunger = max(0, P.hunger - dt * (100 / (300 + T * 45)) * (e.v > SPECIES[e.sp].run * .7 ? 1.5 : 1)); P.water = max(0, P.water - dt * (100 / 380)); if (W.rain > .3) P.water = min(100, P.water + dt * 1.6 * W.rain);
      const h = this.T.height(e.x, e.z), [mx, mz] = this.mouth(e, 0); if ((e.f & F.graze && this.T.height(mx, mz) < .35) || e.f & F.swim) P.water = min(100, P.water + dt * (e.f & F.swim ? 3 : 22)); if (h > VOLC && this.time) { /* summit heat */ e.hp -= e.max * .03 * dt; }
      if (P.hunger <= 0 || P.water <= 0) { e.hp -= e.max * .018 * dt; if (e.hp <= 0) { this.kill(e, null, false); P.by = P.hunger <= 0 ? 'cơn đói' : 'cơn khát'; } } else if (this.time - e.hitT > 5) e.hp = min(e.max, e.hp + e.max * dt * .012 * (P.hunger > 50 && P.water > 50 ? 1.6 : 1) * (e.f & F.crouch && e.v < .5 ? 2.4 : 1)); if (e.hp <= 0 && !P.dead) this.kill(e, null, false);
    }
  }
  // ---- what each player is told ---------------------------------------
  snapshot(pid) {
    const P = this.players.get(pid); if (!P) return null; const e = P.e, R = 150 + SPECIES[e.sp].len * 8, out = []; this.grid.near(e.x, e.z, R, (o) => { if (o.gone || !this.ents.has(o.id) || hypot(o.x - e.x, o.z - e.z) > R) return; out.push(this.pack(o)); });
    return { t: 's', w: +this.time.toFixed(2), e: out, me: { id: e.id, n: P.life || 0, sp: e.sp, k: +e.k.toFixed(3), g: +e.g.toFixed(4), ap: +e.apex.toFixed(4), hp: Math.max(0, Math.round(e.hp * 10) / 10), mx: Math.round(e.max * 10) / 10, hu: Math.round(P.hunger * 10) / 10, wa: Math.round(P.water * 10) / 10, xp: Math.round(P.xp * 10) / 10, ki: P.kills, rd: P.ready ? 1 : 0, dd: P.dead ? 1 : 0, by: P.by || '', st: +e.stun.toFixed(2), sl: +e.slow.toFixed(2), bf: +(e.buff || 0).toFixed(1), bl: e.bleed > 0 ? 1 : 0, cd: +e.scd.toFixed(2), x: +e.x.toFixed(2), z: +e.z.toFixed(2), li: P.line } };
  }
  pack(o) { return [o.id, IDS.indexOf(o.sp), o.coat, Math.round(o.x * 20), Math.round(o.z * 20), Math.round(o.y * 20), Math.round(o.yaw * 100), Math.round(o.v * 20), Math.round(o.k * 1000), o.hp > 0 ? Math.max(1, Math.round((o.hp / o.max) * 100)) : -Math.round((100 * (o.meat || 0)) / (o.meat0 || 1)), o.f | (o.stun > 0 ? F.stun : 0) | (o.slow > 0 ? F.slow : 0)]; }
  board() { return [...this.players.values()].map((p) => [p.pid, p.name, p.e.id, p.e.sp, Math.round(p.e.kg * 10) / 10, p.kills, p.dead ? 1 : 0, Math.round(p.e.x), Math.round(p.e.z)]).sort((a, b) => b[4] - a[4]); }
  drain() { const e = this.events; this.events = []; return e; }
}
const VOLC = 88;
