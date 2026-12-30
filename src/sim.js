// The authoritative world. Runs on whoever hosts the room (or alone, for solo play). No rendering, no DOM.
import { SPECIES, IDS, SKILLS, NEED, APEX, SWALLOW, STARTERS, scaleOf, kgOf, hpOf, dmgOf, meatOf, starter } from './data.js';
import { Grid, FOOD, LAKES, biome, clamp } from './world/terrain.js'; import { ELEMENTS, EL } from './elements.js'; import { Fight, fresh, reachOf } from './cast.js'; import { Saga, PERKS, lvl } from './saga.js'; import { Arena } from './arena.js';
import { weatherAt, dayTime, daylight } from './world/clock.js';
const { sin, cos, atan2, hypot, min, max, abs, PI, random, floor } = Math;
export const F = { crouch: 1, swim: 2, air: 4, dead: 8, graze: 16, player: 32, tired: 64, stun: 128, slow: 256, angry: 512 };
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const rnd = (a, b) => a + random() * (b - a), pickOf = (a) => a[floor(random() * a.length)];
// rough body shape as fractions of length: tail half, front, radius
const FRONT = {}, BACK = {}, RAD = {};
const SHAPE = { trike: [.42, .3, .15], styra: [.42, .3, .14], proto: [.42, .3, .14], anky: [.36, .3, .17], stego: [.36, .3, .1], kentro: [.36, .3, .1], brachio: [.42, .25, .075], amarga: [.4, .28, .085], para: [.4, .3, .08], iguan: [.4, .3, .085], theri: [.36, .28, .1], lizard: [.4, .3, .14], mammal: [.38, .3, .16] };
for (const id of IDS) { const q = SHAPE[id] || [.4, .22, .08]; FRONT[id] = q[0]; BACK[id] = q[1]; RAD[id] = q[2]; }
export const radiusOf = (sp, k) => RAD[sp] * SPECIES[sp].len * k, frontOf = (sp, k) => FRONT[sp] * SPECIES[sp].len * k;

export class Sim {
  constructor(terrain, plants, t0 = 0, opt = {}) {
    this.T = terrain; this.time = t0; this.ents = new Map(); this.players = new Map(); this.nid = 1; this.grid = new Grid(24); this.events = []; this.shots = []; this.zones = []; this.lines = []; this.later = []; this.feud = new Map(); this.spawnT = 0; this.tick = 0; this.gems = new Map(); this.isle = null; this.isleT = 45; this.isleN = 0; this.stormEl = -1;
    this.trees = new Grid(16); for (const t of plants.trees) if (t.r > .22) this.trees.add(t);
    this.food = plants.food; this.foodGrid = new Grid(12); this.traps = plants.food.filter((f) => FOOD[f.ty].fx === 'trap'); for (const f of this.food) this.foodGrid.add(f); this.eaten = new Map(); // id -> time it is back
    this.A = null; if (opt.arena) this.arenaInit(opt);
  }
  ev(...a) { this.events.push(a); }
  // ---- creatures -------------------------------------------------------
  make(sp, x, z, g = random(), o = {}) {
    const e = { id: this.nid++, sp, coat: floor(random() * 6), x, z, y: 0, yaw: rnd(-PI, PI), v: 0, g, apex: 0, f: 0, ...fresh(), hist: [], el: SPECIES[sp].el, hitT: -99, hitBy: 0, mode: 'idle', modeT: 0, tx: x, tz: z, target: 0, think: random() * .4, hunger: rnd(20, 90), st: 100, kx: 0, kz: 0, ...o };
    this.size(e); e.hp = e.max; this.ents.set(e.id, e); return e;
  }
  size(e) { e.k = scaleOf(e.g, e.apex) * (1 + (e.big || 0) + (e.huge || 0)); if (this.A && e.pid) { this.arenaSize(e); e.r = radiusOf(e.sp, e.k); return; } e.kg = kgOf(e.sp, e.k); const m = hpOf(e.sp, e.kg) * (1 + lvl(e, 'heart')) * (e.hpX || 1); if (e.max) e.hp *= m / e.max; e.max = m; e.dmg = dmgOf(e.sp, e.kg); e.r = radiusOf(e.sp, e.k); }
  spot(cx, cz, r0, r1, water = false) { for (let i = 0; i < 24; i++) { const a = rnd(0, 2 * PI), r = rnd(r0, r1), x = cx + sin(a) * r, z = cz + cos(a) * r; if (max(abs(x), abs(z)) < 520 && (water || this.T.height(x, z) > .6) && this.T.slope(x, z) < .7) return [x, z]; } return null; }
  // ---- players ---------------------------------------------------------
  join(pid, info) {
    const old = this.players.get(pid); if (old) return old; if (this.A) return this.arenaJoin(pid, info); const st = info.state || {}, sp = SPECIES[st.sp] && SPECIES[st.sp].tier > 0 ? st.sp : STARTERS.includes(info.start) ? info.start : starter[info.diet] || 'compy';
    let p = null; if (info.near && st.x === undefined) for (const q of this.players.values()) if (!q.dead && !p) p = this.spot(q.e.x, q.e.z, 14, 40); for (let i = 0; i < 30 && !p; i++) { const q = st.x !== undefined ? [st.x, st.z] : this.spot(...[[0, -60], [-60, 60], [150, 20], [-20, 170], [40, -40]][floor(random() * 5)], 20, 90); if (q) p = q; } p = p || [20, 160];
    const e = this.make(sp, p[0], p[1], clamp(+st.g || 0), { pid, shield: 5, f: F.player, yaw: st.yaw || 0, coat: (info.coat | 0) % 6, el: Number.isInteger(st.el ?? info.el) && ELEMENTS[st.el ?? info.el] ? st.el ?? info.el : 0 });
    const P = { pid, name: String(info.name || 'Vô danh').slice(0, 16), e, xp: max(0, +st.xp || 0), hunger: st.hunger ?? 80, water: st.water ?? 80, kills: st.kills | 0, age: 0, dead: 0, life: 1 + floor(random() * 1e6) /* so moves meant for an earlier world are ignored */, ready: false, line: Array.isArray(st.line) ? st.line.filter((s) => SPECIES[s]).slice(0, 4) : [sp], best: 0 };
    e.apex = SPECIES[sp].tier === 4 ? clamp(+st.apex || 0) : 0; this.size(e); e.hp = e.max * clamp(st.hp ?? 1, .1, 1); this.players.set(pid, P); { const pk = {}; for (const k in PERKS) { const n = Math.min(PERKS[k].max, (st.pk && st.pk[k]) | 0); if (n > 0) pk[k] = n; } Object.assign(P, { pk, tk: clamp(st.tk | 0, 0, 9), mk: st.mk | 0, q: [], qn: st.qn | 0, of: null, streak: 0 }); e.pk = pk; this.size(e); e.hp = e.max * clamp(st.hp ?? 1, .1, 1); } this.ev('join', P.name); return P;
  }
  leave(pid) { const P = this.players.get(pid); if (!P) return; if (P.e) { P.e.gone = true; this.ents.delete(P.e.id); } this.players.delete(pid); this.ev('left', P.name); }
  frontF(sp) { return FRONT[sp]; }
  input(pid, m) {
    const P = this.players.get(pid); if (!P) return; const e = P.e;
    if (m.t === 'm') { if (P.dead || !e || m.n !== P.life || this.time < (P.hold || 0)) return; const [x, z, y, yaw, v, f] = m.d; if (![x, z, y, yaw, v].every(Number.isFinite)) return; const d = hypot(x - e.x, z - e.z); const lim = this.time < (P.free || 0) ? 60 : SPECIES[e.sp].run * 3.2 * max(.12, this.time - (P.mt || 0)) + 3; const c = d > lim ? lim / d : 1; e.x += (x - e.x) * c; e.z += (z - e.z) * c; if (this.A) this.fence(e); e.y = clamp(y, -4, 30); e.yaw = yaw; e.v = clamp(v, -6, 40); e.f = (f & (F.crouch | F.swim | F.air | F.graze | F.tired)) | F.player; P.mt = this.time; if (e.f & F.graze) P.drink = this.time; }
    else if (m.t === 'pick') { if (this.A) this.choose(P, m); } else if (P.dead) { if (m.t === 'respawn' && !this.A && this.time > P.dead + 2) this.respawn(P); }
    else if (m.t === 'bite') this.bite(e, m); else if (m.t === 'skill') this.cast(e, m.i | 0, m); else if (m.t === 'roar') { if (e.cd < 1.2) { e.cd = max(e.cd, .4); this.fx(e.x, e.z, 'act', e.id, 'roar'); } }
    else if (m.t === 'evolve') this.evolve(P, m.sp); else if (m.t === 'perk') this.perk(P, m.i);
  }
  respawn(P) {
    // death costs growth, never the species: half of what this stage had
    const sp = P.e.sp, g = P.e.g * .5, p = this.spot(P.e.x, P.e.z, 90, 220) || [20, 160], coat = P.e.coat, el = P.e.el; this.ents.delete(P.e.id); P.e = this.make(sp, p[0], p[1], g, { pid: P.pid, shield: 7, f: F.player, coat, el, pk: P.pk, apex: P.e.apex * .7 }); P.dead = 0; P.hunger = P.water = 80; P.age = 0; P.ready = false; P.streak = 0; P.life = (P.life || 0) + 1;
  }
  evolve(P, sp) { const e = P.e, S = SPECIES[e.sp]; if (!P.ready || !S.next.includes(sp)) return; e.cds = [0, 0, 0]; e.casts = []; e.cones = []; e.rush = e.orb = null; e.sp = sp; e.g = 0; e.max = 0; this.size(e); e.hp = e.max; P.ready = false; P.line.push(sp); P.hunger = max(P.hunger, 70); this.ev('evolve', e.id, P.name, sp); }
  feed(e, val, kind) {
    if (!e.pid) { e.hunger = min(100, e.hunger + 45); e.hp = min(e.max, e.hp + e.max * .1); return; }
    if (this.A) { this.mend(e, e.max * (kind === 'meat' ? .05 : .04)); this.ev('eat', e.id, kind, 0); return; }
    const P = this.players.get(e.pid), S = SPECIES[e.sp], mul = kind === 'bonus' ? 1 : kind === 'any' ? [.7, .7, 1.3, 3.4, 8][S.tier] : kind === 'plant' ? (S.diet === 'plant' ? [.4, .4, .62, 1.7, 5.5][S.tier] : [.55, .55, .8, 1.8, 3.8][S.tier]) : S.diet === 'meat' ? 1 : .35; val *= mul * (1 + lvl(e, 'belly')); const need = NEED[S.tier];
    P.xp += val; P.hunger = min(100, P.hunger + (650 * val) / need); e.hp = min(e.max, e.hp + e.max * min(.12, (1.2 * val) / need)); if (kind === 'meat') P.water = min(100, P.water + (160 * val) / need);
    if (e.g < 1) { e.g = min(1, e.g + val / need); if (e.g >= 1 && S.next.length) P.ready = true; } else if (S.tier === 4) e.apex = min(1, e.apex + val / APEX); this.size(e); this.ev('eat', e.id, kind, +val.toFixed(1));
  }
  // ---- fighting --------------------------------------------------------
  mouth(e, extra = 0) { const d = FRONT[e.sp] * SPECIES[e.sp].len * e.k + extra; return [e.x + sin(e.yaw) * d, e.z + cos(e.yaw) * d]; }
  /** distance from a point to the body of o */
  gap(px, pz, o) { const L = SPECIES[o.sp].len * o.k, s = sin(o.yaw), c = cos(o.yaw), dx = px - o.x, dz = pz - o.z, t = clamp(dx * s + dz * c, -BACK[o.sp] * L, FRONT[o.sp] * L); return hypot(dx - s * t, dz - c * t) - o.r; }
  /** eat the closest plant near a point; every special plant does something of its own */
  graze(e, mx, mz, r) {
    let p = null, bd = 1e9; const herb = SPECIES[e.sp].diet === 'plant'; this.foodGrid.near(mx, mz, r + 3, (f) => { const F0 = FOOD[f.ty]; if (this.eaten.has(f.id) || e.kg < F0.min || (!e.pid && F0.fx)) return; let d = hypot(f.x - mx, f.z - mz) - F0.r; if (d >= r) return; if (!F0.fx && !herb) d += 1; if (d < bd) { bd = d; p = f; } });
    if (!p) return false; const F0 = FOOD[p.ty]; if (F0.fx) { if (F0.fx === 'boom') { this.burst(p, e); return true; } this.eaten.set(p.id, this.time + F0.regrow); this.ev('plant', p.id, 0); this.feed(e, F0.value, 'any'); this.bless(e, F0, p); { const Q = this.of(e); this.quest(Q, 'magic'); this.quest(Q, 'plant'); } return true; }
    p.left = (p.left ?? 1) - clamp(.34 + (e.kg / 3000), .34, 1); const got = F0.value * (p.left <= .02 ? 1 : .34); if (p.left <= .02) { p.left = 1; this.eaten.set(p.id, this.time + F0.regrow); this.ev('plant', p.id, 0); } this.feed(e, got, F0.any ? 'any' : 'plant'); this.quest(this.of(e), 'plant'); return true;
  }
  /** what a special plant gives */
  bless(e, F0, p) {
    const P = this.players.get(e.pid), B = { rage: { dmg: .35, rage: 1 }, speed: { spd: 1.35 }, armor: { arm: .45 }, thorn: { thorn: 1, refl: .25 }, hide: { hide: 1, spd: 1.1 }, giant: { big: .25, dmg: .1 } }[F0.fx]; this.fx(e.x, e.z, 'bless', e.id, p.ty);
    if (B) this.buff(e, { ...B, dur: F0.dur, key: F0.fx }); else if (F0.fx === 'heal') { e.pois = e.burn = 0; this.mend(e, e.max * .4); } else if (F0.fx === 'water') { if (P) P.water = 100; e.burn = e.pois = e.sunder = e.weak = 0; this.mend(e, e.max * .1); } else if (F0.fx === 'reset') { e.cds = [0, 0, 0]; if (e.pid) this.ev('zap', e.pid); }
    else if (F0.fx === 'dual') { e.el2 = (p.id * 7 + e.el + 1 + floor(this.time / 60)) % ELEMENTS.length; if (e.el2 === e.el) e.el2 = (e.el2 + 3) % ELEMENTS.length; e.el2T = F0.dur; } else if (F0.fx === 'grow' && P) this.feed(e, NEED[SPECIES[e.sp].tier] * .16, 'any');
  }
  burst(p, e) { if (this.eaten.has(p.id)) return; this.eaten.set(p.id, this.time + FOOD[p.ty].regrow); this.ev('plant', p.id, 0); const el = [EL.fire, EL.poison, EL.volt][p.id % 3], D = { id: 0, sp: 'lizard', x: p.x, z: p.z, yaw: 0, kg: max(20, e.kg), dmg: e.dmg, dmgB: 0, weak: 0, leech: 0, el, el2: -1, k: 1, pid: e.pid }; this.later.push({ t: .18, fn: () => { this.fx(p.x, p.z, 'area', el, p.x, p.z, 6, 'burst', 0, 0); this.grid.near(p.x, p.z, 16, (o) => { if (o.hp > 0 && !o.gone && this.gap(p.x, p.z, o) < 5.5) { if (this.damage(o, D.dmg * 1.5 * (o === e ? .4 : 1), o === e ? null : e, 'skill', { el }) && o.hp > 0) { this.shove(o, p.x, p.z, 8); this.lift(o, 5); } } }); this.pop(p.x, p.z, 4.5, e); } }); }
  /** attacks set off bomb plants */
  pop(x, z, r, e) { this.foodGrid.near(x, z, r + 1, (f) => { if (FOOD[f.ty].fx === 'boom' && !this.eaten.has(f.id) && hypot(f.x - x, f.z - z) < r + .8) this.burst(f, this.boss(e)); }); }
  kill(o, by, swallowed) {
    if (o.own) { o.hp = 0; o.gone = true; this.ents.delete(o.id); this.fx(o.x, o.z, 'puff', o.el, o.x, o.z); return; } by = this.boss(by); o.hp = 0; o.f |= F.dead; o.v = 0; o.casts = []; o.cones = []; o.rush = o.orb = o.grab = o.bw = null; o.bf = []; o.burrow = o.hide = 0; o.meat0 = o.meat = meatOf(o.kg); o.rot = 75; if (swallowed) { o.meat = 0; o.rot = .1; if (by) this.feed(by, o.meat0, 'meat'); }
    const K = by && by.pid && this.players.get(by.pid); if (o.boss) this.loot(o); if (K) { K.kills++; if (swallowed) this.quest(K, 'swallow'); if (!this.A) this.prize(K, o); } if (by && SPECIES[o.sp].tier) this[K || o.pid ? 'ev' : 'fxk'](...(K || o.pid ? [] : [o]), 'kill', by.id, o.id, K ? K.name : '', o.pid ? this.players.get(o.pid).name : '', o.sp, by.sp, swallowed ? 1 : 0);
    if (o.pid) { const P = this.players.get(o.pid); P.dead = this.time || .001; P.by = K ? K.name : by ? SPECIES[by.sp].name : ''; if (this.A) this.fell(P, K, o); }
  }
  fxk(o, ...a) { this.fx(o.x, o.z, ...a); }
  // ---- minds -----------------------------------------------------------
  flee(e, from, t) { e.mode = 'flee'; e.modeT = t; e.target = from.id; }
  go(e, m, t, x, z) { e.mode = m; e.modeT = t; if (x !== undefined) { e.tx = x; e.tz = z; } }
  mind(e) {
    if (e.own) return this.heel(e); if (e.bot) return this.duel(e); if (e.boss) return this.bossMind(e);
    const S = SPECIES[e.sp], small = S.tier === 0, sense = (small ? 11 : 20 + S.len * 2.2) * this.vision; let threat = null, td = 1e9, prey = null, pv = 0;
    const hungry = e.hunger < 72 || e.angry;
    this.grid.near(e.x, e.z, sense * 1.25, (o) => {
      if (o === e || o.hp <= 0 || o.gone || o.hide || o.burrow || (e.own && !this.foe(e, o))) return; let d = hypot(o.x - e.x, o.z - e.z); if (d > sense * 1.25) return; const hide = o.f & F.crouch ? .4 : 1; const seen = d < sense * hide; if (!seen) return;
      const D = SPECIES[o.sp].diet === 'meat' || o.pid; if (D && o.kg > e.kg * 1.6 && o.sp !== e.sp) { const w = d * (o.v > 1 ? .8 : 1.2); if (d < sense * (small ? 1 : .62) && w < td) { td = w; threat = o; } }
      else if (S.diet === 'meat' && hungry && o.sp !== e.sp && o.kg < e.kg * (o.pid ? 1.35 : .8) && o.kg > e.kg * .012) { if (o.pid && ((o.age0 ?? 99) < 0 || (o.hunted || 0) >= (SPECIES[o.sp].tier < 3 ? 1 : 2) || o.kg < e.kg * .03)) return; /* giants do not bother with crumbs */ const w = (Math.pow(o.kg, .3) * (o.pid ? 1.15 : 1)) / (6 + d); if (w > pv) { pv = w; prey = o; } }
    });
    if (e.provoked) { const a = this.ents.get(e.provoked); e.provoked = 0; if (a && a.hp > 0) { const brave = !small && (S.tier >= 3 || S.diet === 'meat') && a.kg < e.kg * 2.4 && e.hp > e.max * .22; if (brave) { e.mode = 'hunt'; e.target = a.id; e.modeT = 14; e.angry = 1; } else this.flee(e, a, 7); this.grid.near(e.x, e.z, 28, (o) => { if (o !== e && !o.pid && o.sp === e.sp && o.hp > 0 && o.mode !== 'hunt' && o.mode !== 'flee') { if (brave && S.diet === 'plant') { o.mode = 'hunt'; o.target = a.id; o.modeT = 9; } else this.flee(o, a, 5); } }); return; } }
    if (e.mode === 'flee' && e.modeT > 0) return; if (e.mode === 'hunt' && e.modeT > 0) { const o = this.ents.get(e.target); if (o && o.hp > 0 && hypot(o.x - e.x, o.z - e.z) < sense * 1.7) { if (e.hp > e.max * .2) return; this.flee(e, o, 8); return; } e.mode = 'idle'; e.modeT = 1; e.angry = 0; }
    if (threat) { this.flee(e, threat, rnd(3, 5)); return; } if (prey && random() < .75) { e.mode = 'hunt'; e.target = prey.id; e.modeT = rnd(8, 14); return; }
    if (e.modeT > 0) return; const q = random(); e.angry = 0;
    if (S.diet === 'plant' && q < .5) { let f = null, fd = 40; this.foodGrid.near(e.x, e.z, 34, (o) => { const d = hypot(o.x - e.x, o.z - e.z); if (!this.eaten.has(o.id) && d < fd && d > 3) { fd = d; f = o; } }); if (f) return this.go(e, 'graze', rnd(8, 15), f.x, f.z); }
    if (S.diet === 'meat' && hungry) { let c = null, cd = 60; this.grid.near(e.x, e.z, 50, (o) => { if (o.hp <= 0 && !o.gone && o.meat > 0) { const d = hypot(o.x - e.x, o.z - e.z); if (d < cd) { cd = d; c = o; } } }); if (c) return this.go(e, 'scavenge', 14, c.x, c.z); }
    if (q < .62 || small) { let cx = e.x, cz = e.z; const h = e.herd && this.ents.get(e.herd); if (h && h !== e) { cx = h.x; cz = h.z; } const p = this.spot(cx, cz, 5, small ? 14 : 45); if (p) return this.go(e, 'walk', rnd(5, 12), p[0], p[1]); } this.go(e, 'idle', rnd(2, 6));
  }
  /** summoned shadows stay with their master and fight what the master fights */
  heel(e) {
    const m = this.ents.get(e.own); if (!m || m.hp <= 0) { e.ttl = 0; return; } const o = this.ents.get(e.target); if (e.mode === 'hunt' && o && this.foe(e, o) && hypot(o.x - m.x, o.z - m.z) < 34) { e.modeT = 4; return; }
    const q = this.nearest(e, m.x, m.z, 20); if (q) { e.mode = 'hunt'; e.target = q.id; e.modeT = 4; } else this.go(e, 'walk', 2, m.x + rnd(-3, 3), m.z + rnd(-3, 3));
  }
  /** pick a skill that makes sense right now */
  useSkill(e, o, d, face) {
    if (e.gcd > 0 || e.stun > 0 || e.own) return; const L = SPECIES[e.sp].len * e.k, l = SKILLS[e.sp]; const a = floor(random() * 3); for (let j = 0; j < 3; j++) { const i = (a + j) % 3, k = l[i]; if (e.cds[i] > 0) continue; const r = reachOf(k, L) + o.r; if (d > r * .85 || (k.aim && face > .45 && r > L)) continue; if (!r && d > L + 3) continue; if (this.cast(e, i, { yaw: k.aim ? atan2(o.x - e.x, o.z - e.z) : undefined, id: o.id })) { e.gcd = e.bot ? rnd(1.3, 3) : rnd(2.2, 4.5) * (o.pid ? 1.15 : 1); return; } } e.gcd = .4;
  }
  act(e, dt) {
    const S = SPECIES[e.sp]; let want = 0, ty = e.yaw; e.f &= F.player | F.dead; const far = (x, z) => hypot(x - e.x, z - e.z), dir = (x, z) => atan2(x - e.x, z - e.z); const run = S.run * (S.tier === 0 ? .82 : e.own ? 1.25 : .93) * (.82 + .18 * e.g);
    if (e.mode === 'flee') { const o = this.ents.get(e.target); if (o) { const d = far(o.x, o.z); ty = dir(o.x, o.z) + PI + sin(this.time * 1.3 + e.id) * .5; want = run * (e.st > 0 ? 1 : .7); if (d > 60) e.modeT = 0; } else e.modeT = 0; }
    else if (e.mode === 'hunt') {
      const o = this.ents.get(e.target); if (!o || o.hp <= 0) { e.modeT = 0; e.angry = 0; if (o && o.hp <= 0 && !o.gone && S.diet === 'meat') this.go(e, 'scavenge', 14, o.x, o.z); } else {
        const [mx, mz] = this.mouth(e, 0), g = this.gap(mx, mz, o), L = S.len * e.k, d = far(o.x, o.z); ty = dir(o.x + sin(o.yaw) * o.v * .25, o.z + cos(o.yaw) * o.v * .25); want = g > L * .1 ? run * (e.st > 5 ? 1 : .62) : g > 0 ? run * .3 : 0; const face = abs(wrap(ty - e.yaw)); e.f |= F.angry;
        if (o.hide || o.burrow) { e.modeT = 0; return; } if (g < L * .12 + .35 && face < .8) { if (e.cd <= 0) this.bite(e, { id: o.id }); } this.useSkill(e, o, d - o.r, face);
      }
    } else if (e.mode === 'graze' || e.mode === 'scavenge' || e.mode === 'walk' || e.mode === 'dash') {
      const front = FRONT[e.sp] * S.len * e.k, d = far(e.tx, e.tz), stop = e.mode === 'walk' || e.mode === 'dash' ? 1.5 : front + .3; ty = dir(e.tx, e.tz); if (d > stop) want = (e.mode === 'scavenge' ? .55 : e.mode === 'dash' ? .93 : .24) * S.run; else if (e.mode === 'walk' || e.mode === 'dash') e.modeT = 0; else { e.f |= F.graze; if (e.mode === 'scavenge' && e.cd <= 0) { if (!this.bite(e)) e.modeT = 0; } e.hunger = min(100, e.hunger + dt * 5); }
    }
    if (e.stun > 0) want = 0; want *= e.spd ?? 1; e.st = clamp(e.st + (want > S.run * .6 ? -5 : 7) * dt, 0, 100); if (e.rush) { want = S.run * e.rush.sp * .85; ty = e.yaw; if (e.rush.vy && !e.rush.up) { e.rush.up = 1; e.vy = e.rush.vy; e.h = .02; } }
    // keep out of deep water and off cliffs
    if (want > 0) { const a = 5 + e.v * .5, H = this.T.height(e.x + sin(ty) * a, e.z + cos(ty) * a), dep = e.sp === 'spino' ? -9 : -.5 - S.len * .07; if (H < dep || max(abs(e.x), abs(e.z)) > 530) { const l = this.T.height(e.x + sin(ty + 1) * a, e.z + cos(ty + 1) * a), r = this.T.height(e.x + sin(ty - 1) * a, e.z + cos(ty - 1) * a); ty += l > r ? 1.3 : -1.3; if (e.mode === 'walk') e.modeT = 0; if (max(l, r) < dep) ty = atan2(-e.x, -e.z); } }
    const tr = (2.6 / (1 + S.len * e.k * .11)) * dt * (want > S.run * .5 ? 1.25 : 1), dy = clamp(wrap(ty - e.yaw), -tr, tr); if (want > 0 || e.mode === 'hunt') e.yaw = wrap(e.yaw + dy); const al = abs(wrap(ty - e.yaw)); if (al > 1.2) want *= .45;
    e.v += clamp(want - e.v, -14 * dt, 9 * dt * (S.tier < 2 ? 2 : 1)); this.move(e, dt);
  }
  move(e, dt) {
    if (e.h > 0) { e.vy -= 15 * dt; e.h = max(0, e.h + e.vy * dt); if (e.h <= 0) e.vy = 0; }
    const sl = this.T.height(e.x + sin(e.yaw) * 1.5, e.z + cos(e.yaw) * 1.5) - this.T.height(e.x, e.z), f = clamp(1 - max(0, sl) * .3, .25, 1); e.x += (sin(e.yaw) * e.v * f + e.kx) * dt; e.z += (cos(e.yaw) * e.v * f + e.kz) * dt; const dk = Math.exp(-5 * dt); e.kx *= dk; e.kz *= dk;
    this.trees.near(e.x, e.z, 4, (t) => { if (t.r < e.r * .32) return; const d = hypot(e.x - t.x, e.z - t.z), m = t.r + e.r * .75; if (d < m && d > .001) { e.x += ((e.x - t.x) / d) * (m - d); e.z += ((e.z - t.z) / d) * (m - d); } }); const h = this.T.height(e.x, e.z); e.y = h < -.25 * SPECIES[e.sp].len * e.k * .5 ? -h - .3 * e.k * SPECIES[e.sp].len * .3 : 0; if (e.y > 0) e.f |= F.swim; if (e.h > .05) { e.y += e.h; e.f = (e.f & ~F.swim) | F.air; }
  }
  // ---- population ------------------------------------------------------
  populate() {
    // The island is divided into squares. Every square near a player holds the same modest mix: a few of each size, half hunters, half grazers, all elements in turn.
    const ps = [...this.players.values()].filter((p) => !p.dead), cells = new Map(), key = (x, z) => floor(x / CELL) * 100 + floor(z / CELL), cell = (k) => cells.get(k) || cells.set(k, { t: [0, 0, 0, 0, 0], meat: [0, 0, 0, 0, 0], el: new Array(ELEMENTS.length).fill(0), sp: {} }).get(k); if (!ps.length) return; let bots = 0;
    for (const e of this.ents.values()) {
      if (e.pid || e.own || e.boss) continue; let n = 1e9; for (const p of ps) n = min(n, hypot(p.e.x - e.x, p.e.z - e.z)); const T = SPECIES[e.sp].tier; if (n > 240) { e.gone = true; this.ents.delete(e.id); continue; } if (e.hp <= 0) continue; const c = cell(key(e.x, e.z)); if (c.t[T] >= QUOTA[4][T] + 3 && n > 110 && e.mode !== 'hunt') { e.gone = true; this.ents.delete(e.id); continue; }
      bots++; c.t[T]++; if (SPECIES[e.sp].diet === 'meat') c.meat[T]++; if (e.el >= 0) c.el[e.el]++; c.sp[e.sp] = (c.sp[e.sp] || 0) + 1;
    }
    if (bots > 90 + 60 * min(5, ps.length)) return;
    for (const p of ps) {
      const T = SPECIES[p.e.sp].tier, start = p.age < 2, l = [], a = floor(p.e.x / CELL), b = floor(p.e.z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const x = (i + .5) * CELL, z = (j + .5) * CELL; if (hypot(x - p.e.x, z - p.e.z) > 185 || max(abs(x), abs(z)) > 520 || this.T.height(x, z) < -6) continue; const c = cell(i * 100 + j); for (let q = 0; q < 5; q++) { const want = floor(QUOTA[T][q] + (((i * 7 + j * 13 + q * 5) % 10) + 10) % 10 / 10); if (c.t[q] < want) l.push([i, j, q, want - c.t[q], c]); } }
      if (!l.length) continue; const [i, j, q, lack, c] = pickOf(l), keep = q > T ? (start ? 70 : 80) : q === T ? (start ? 36 : 50) : q ? 32 : start ? 12 : 24; let at = null; for (let k = 0; k < 10 && !at; k++) { const x = (i + random()) * CELL, z = (j + random()) * CELL; if (this.T.height(x, z) > .6 && this.T.slope(x, z) < .7 && max(abs(x), abs(z)) < 520 && ps.every((o) => hypot(o.e.x - x, o.e.z - z) > keep)) { at = [x, z]; if (q > 2) this.grid.near(x, z, 40, (o) => { if (!o.pid && o.hp > 0 && SPECIES[o.sp].tier > 2 && hypot(o.x - x, o.z - z) < 38) at = null; }); } }
      if (!at) continue; const diet = c.meat[q] * 2 > c.t[q] ? 'plant' : c.meat[q] * 2 < c.t[q] ? 'meat' : random() < .5 ? 'meat' : 'plant'; let pool = IDS.filter((s) => SPECIES[s].tier === q && (!q || SPECIES[s].diet === diet)); const few = min(...pool.map((s) => c.sp[s] || 0)); pool = pool.filter((s) => (c.sp[s] || 0) === few); const sp = pickOf(pool);
      const el = SPECIES[sp].tier ? c.el.map((_, m) => { let n = random() * .5; for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) { const o = cells.get((i + u) * 100 + j + w); if (o) n += o.el[m] * (u || w ? .5 : 2); } return n; }) : null, elem = el ? el.indexOf(min(...el)) : -1;
      const n = min(lack, q === 0 ? 3 : q > 2 ? 1 : 2); let lead = 0; for (let k = 0; k < n; k++) { const r = k ? this.spot(at[0], at[1], 1, 9) : at; if (!r) continue; const e = this.make(sp, r[0], r[1], random() ** .8, { el: elem }); e.gcd = rnd(1, 4); if (!lead) lead = e.id; e.herd = lead; }
    }
  }
  step(dt) {
    this.time += dt; this.tick++; const W = weatherAt(this.time), L = daylight(dayTime(this.time)); this.vision = (.62 + .38 * L) * (1 - .35 * W.fog - .2 * W.rain); this.grid.clear(); for (const e of this.ents.values()) this.grid.add(e);
    this.spawnT -= dt; if (this.A) this.spawnT = 9; if (this.spawnT <= 0) { let boot = false; for (const p of this.players.values()) if (p.age < 2) boot = true; for (let i = 0; i < (boot ? 70 : 2); i++) { this.populate(); if (boot) { this.grid.clear(); for (const e of this.ents.values()) this.grid.add(e); } } this.spawnT = boot ? .5 : .8; }
    for (const [id, t] of this.eaten) if (t < this.time) { this.eaten.delete(id); this.ev('plant', id, 1); }
    for (const e of this.ents.values()) {
      if (e.boss && e.hp > 0) e.stun = min(e.stun, .25); if (e.hp <= 0) { e.rot -= dt; if (e.rot <= 0 && !e.pid) this.ents.delete(e.id); continue; }
      if (e.ttl !== undefined && (e.ttl -= dt) <= 0) { this.kill(e, null); continue; } e.hist.push({ t: this.time, x: e.x, z: e.z, yaw: e.yaw }); if (e.hist.length > 11) e.hist.shift(); if (!this.fightStep(e, dt)) continue; e.hunger = max(0, e.hunger - dt * .8);
      if (!e.pid || e.bot) { e.hunted = 0; e.think -= dt; if (e.think <= 0) { e.think = rnd(.25, .5); this.mind(e); } this.act(e, dt); if (!e.bot && this.time - e.hitT > 8) e.hp = min(e.max, e.hp + e.max * .02 * dt); } else e.hunted = 0;
    }
    for (const e of this.ents.values()) if (e.mode === 'hunt' && !e.own && e.hp > 0) { const o = this.ents.get(e.target); if (o && o.pid) o.hunted = (o.hunted || 0) + 1; }
    const wait = this.later; this.later = []; for (const l of wait) if ((l.t -= dt) <= 0) l.fn(); else this.later.push(l); this.shots = this.shots.filter((s) => this.fly(s, dt)); this.zones = this.zones.filter((q) => this.zoneStep(q, dt));
    this.lines = this.lines.filter((l) => { l.t += dt; while (l.i < l.o.n && l.t >= (l.o.dur * l.i) / l.o.n) { const q = (l.i + .7) / l.o.n, w = l.w * (1 + ((l.o.wide || 1) - 1) * q), one = l.o.n === 1; for (let j = 0; j < (one ? 12 : 1); j++) { const f = this.len(l.e) * .3 + l.len * (one ? (j + .5) / 12 : q), x = l.x + sin(l.yaw) * f, z = l.z + cos(l.yaw) * f; this.each(x, z, w, l.e, (o) => { if (l.hit.has(o.id)) return; l.hit.add(o.id); this.strike(l.e, o, l.o.d, { ...l.o, el: l.el }, l.x, l.z); }); this.pop(x, z, w, l.e); } l.i++; } return l.i < l.o.n; });
    if (this.tick % 20 === 0) for (const f of this.traps) { if (this.eaten.has(f.id)) continue; if ((f.snap = (f.snap || 0) - 1) > 0) continue; const o = this.nearest({ id: -1, sp: 'lizard' }, f.x, f.z, 1.7); if (o && o.kg < 900) { f.snap = 5; this.fx(f.x, f.z, 'snap', f.id, o.id); this.damage(o, o.max * .09, null, 'skill', { el: EL.wood }); if (o.hp > 0) o.root = max(o.root, 1.1); } }
    if (this.A) return this.arenaStep(dt); this.sagaStep(dt);
    for (const P of this.players.values()) {
      const e = P.e; P.age += dt; e.age0 = P.age - 20; if (P.dead) continue; const T = SPECIES[e.sp].tier; P.hunger = max(0, P.hunger - dt * (100 / (300 + T * 45)) * (e.v > SPECIES[e.sp].run * .7 ? 1.5 : 1)); P.water = max(0, P.water - dt * (100 / 380)); if (W.rain > .3) P.water = min(100, P.water + dt * 1.6 * W.rain);
      const h = this.T.height(e.x, e.z), [mx, mz] = this.mouth(e, 0); if ((e.f & F.graze && this.T.height(mx, mz) < .35) || e.f & F.swim) P.water = min(100, P.water + dt * (e.f & F.swim ? 3 : 22)); if (h > VOLC && this.time) { /* summit heat */ e.hp -= e.max * .03 * dt; }
      if (P.hunger <= 0 || P.water <= 0) { e.hp -= e.max * .018 * dt; if (e.hp <= 0) { this.kill(e, null, false); P.by = P.hunger <= 0 ? 'cơn đói' : 'cơn khát'; } } else if (this.time - e.hitT > 5) e.hp = min(e.max, e.hp + e.max * dt * .012 * (P.hunger > 50 && P.water > 50 ? 1.6 : 1) * (e.f & F.crouch && e.v < .5 ? 2.4 : 1)); if (e.hp <= 0 && !P.dead) this.kill(e, null, false);
    }
  }
  // ---- what each player is told ---------------------------------------
  snapshot(pid) {
    const P = this.players.get(pid); if (!P) return null; const e = P.e, R = 150 + SPECIES[e.sp].len * 8, out = []; this.grid.near(e.x, e.z, R, (o) => { if (o.gone || !this.ents.has(o.id) || hypot(o.x - e.x, o.z - e.z) > R) return; out.push(this.pack(o)); });
    return { t: 's', w: +this.time.toFixed(2), e: out, me: { id: e.id, n: P.life || 0, sp: e.sp, k: +e.k.toFixed(3), g: +e.g.toFixed(4), ap: +e.apex.toFixed(4), hp: Math.max(0, Math.round(e.hp * 10) / 10), mx: Math.round(e.max * 10) / 10, hu: Math.round(P.hunger * 10) / 10, wa: Math.round(P.water * 10) / 10, xp: Math.round(P.xp * 10) / 10, ki: P.kills, rd: P.ready ? 1 : 0, dd: P.dead ? 1 : 0, by: P.by || '', st: +e.stun.toFixed(2), ms: +(e.spd ?? 1).toFixed(2), cd: e.cds.map((v) => +v.toFixed(2)), hs: +e.haste.toFixed(2), el: e.el, e2: e.el2, bs: e.bf.filter((b) => b.t < 60).slice(0, 6).map((b) => [b.key || (b.big ? 'giant' : b.rage ? 'rage' : b.block ? 'block' : b.refl ? 'refl' : b.burrow ? 'burrow' : b.arm ? 'armor' : b.spd ? 'speed' : 'buff'), +b.t.toFixed(1)]), wk: e.weak > 0 ? 1 : 0, pk: P.pk, tk: P.tk, mk: P.mk, of: P.of, q: P.q, qn: P.qn, ...(this.A && { sc: P.sc, ds: P.ds, as: P.as, mid: this.A.id }), x: +e.x.toFixed(2), z: +e.z.toFixed(2), li: P.line } };
  }
  pack(o) { return [o.id, IDS.indexOf(o.sp), o.coat, Math.round(o.x * 20), Math.round(o.z * 20), Math.round(o.y * 20), Math.round(o.yaw * 100), Math.round(o.v * 20), Math.round(o.k * 1000), o.hp > 0 ? Math.max(1, Math.round((o.hp / o.max) * 100)) : -Math.round((100 * (o.meat || 0)) / (o.meat0 || 1)), o.f | (o.stun > 0 ? F.stun : 0) | (o.slow > 0 ? F.slow : 0), o.el + 1, this.mask(o)]; }
  board() { return [...this.players.values()].map((p) => [p.pid, p.name, p.e.id, p.e.sp, Math.round(p.e.kg * 10) / 10, p.kills, p.dead ? 1 : 0, Math.round(p.e.x), Math.round(p.e.z), ...(this.A ? [p.sc, p.ds, p.as, p.bot ? 1 : 0] : [])]).sort((a, b) => this.A ? b[9] - a[9] || b[5] - a[5] || a[10] - b[10] : b[4] - a[4]); }
  drain() { const e = this.events; this.events = []; return e; }
}
const VOLC = 88, CELL = 130;
/** animals of each size per square, by the tier of the player there; fractions are spread over neighbouring squares */
const QUOTA = [[], [4, 4.5, 3, 1.2, .5], [4, 4, 3.6, 1.6, .6], [3, 3, 4, 2.8, .8], [2, 3, 3.6, 3.6, 1.5]];
Object.assign(Sim.prototype, Fight, Saga, Arena);
