// The fighting half of the world: hits, elements, statuses, reactions and the building blocks of skills.
// Mixed into Sim. Runs only on the host; everything visible is announced through events (see fx/skillfx.js).
import { SPECIES, SKILLS, SWALLOW, meatOf } from './data.js';
import { ELEMENTS, EL, versus, reaction, S } from './elements.js'; import { lvl } from './saga.js';
const { sin, cos, atan2, hypot, min, max, abs, PI, random, floor } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
for (const l of Object.values(SKILLS)) for (const k of l) k.ops.sort((a, b) => a.t - b.t);
/** how far a skill reaches, for bots and for aiming help */
export const reachOf = (k, L) => { let m = 0; for (const o of k.ops) { const v = (q) => (q ? q[0] * L + q[1] : 0); if (o.op === 'area' || o.op === 'cone') m = max(m, v(o.r) + abs(o.f || 0) * L); else if (o.op === 'line') m = max(m, v(o.len)); else if (o.op === 'proj') m = max(m, o.sp * o.dur * .7); else if (o.op === 'rush' && o.d) m = max(m, 10 * o.dur * o.sp * .7); else if (o.op === 'zone') m = max(m, o.seek ? v(o.seek) : v(o.r) + (o.move ? o.move * 1.5 : 0)); else if (['rain', 'chain', 'blink'].includes(o.op)) m = max(m, v(o.r)); else if (o.op === 'summon' || o.op === 'fear') m = max(m, 14); else if (o.op === 'orbit') m = max(m, v(o.r) + 1); } return m; };
const HURT = ['burn', 'pois', 'chill', 'wet', 'shock', 'sunder', 'heavy', 'weak', 'dazzle', 'root', 'gust', 'rxT', 'iceCd', 'rootCd', 'leaf'];
export const TIMERS = ['cd', 'gcd', 'stun', 'slow', 'modeT', 'shield', ...HURT];
export const fresh = () => ({ cds: [0, 0, 0], bf: [], casts: [], cones: [], aura: -1, auraT: 0, el2: -1, el2T: 0, burnD: 0, poisN: 0, poisD: 0, chillN: 0, ward: 0, h: 0, vy: 0, spd: 1, dmgB: 0, arm: 0, leech: 0, refl: 0, block: 0, haste: 0, frozen: 0, big: 0, ...Object.fromEntries(TIMERS.map((k) => [k, 0])) });

export const Fight = {
  // ---- who and where ---------------------------------------------------------
  len(e) { return SPECIES[e.sp].len * e.k; },
  boss(e) { return e && e.own ? this.ents.get(e.own) || e : e; },
  foe(e, o) { if (!o || o === e || o.hp <= 0 || o.gone || o.burrow) return false; const a = this.boss(e), b = this.boss(o); if (a === b) return false; return !(!a.pid && !b.pid && a.sp === b.sp && a.target !== b.id); },
  /** players do not heal somebody they fought half a minute ago */
  ally(e, o) { const a = this.boss(e), b = this.boss(o); if (a === b) return true; if (a.pid && b.pid) return this.time - (this.feud.get(a.pid + b.pid) ?? -99) > 25; return !a.pid && !b.pid && a.sp === b.sp; },
  each(x, z, r, e, f) { this.grid.near(x, z, r + 9, (o) => { if (this.foe(e, o) && this.gap(x, z, o) < r) f(o); }); },
  nearest(e, x, z, r, skip) { let b = null, bd = 1e9; this.grid.near(x, z, r, (o) => { if (!this.foe(e, o) || skip?.has(o.id) || SPECIES[o.sp].tier === 0 && random() < .7) return; const d = this.gap(x, z, o); if (d < r && d < bd) { bd = d; b = o; } }); return b; },
  /** a world event that only players near (x, z) need to hear about */
  fx(x, z, ...a) { a.p = [x, z]; this.events.push(a); },
  // ---- getting hurt -----------------------------------------------------------
  damage(o, d, by, kind, q = {}) {
    if (o.hp <= 0 || o.shield > 0 || o.burrow || (this.A && this.A.ph !== 'fight')) return 0; const B = this.boss(by), P = by && SPECIES[by.sp];
    if (by && kind === 'bite' && !by.own && !o.own && by.kg >= o.kg * SWALLOW && P.diet === 'meat' && this.gulps(B, o)) { o.hp = 0; o.gone = true; this.fx(o.x, o.z, 'swallow', by.id, o.id, o.x, o.z); this.kill(o, by, true); return d; }
    let el = q.el ?? (by ? by.el : -1); if (by && by.el2 >= 0 && kind !== 'refl' && (by.alt = !by.alt)) el = by.el2;
    let v = versus(el, o.el); if (v > 1) v += lvl(B, 'core') * .5; d *= v; if (this.isle && this.isle.k === 'storm' && el === this.isle.el) d *= 1.25; let crit = 0; if (B && B.pk) { d *= 1 + lvl(B, 'fang'); if (kind !== 'dot' && kind !== 'refl' && random() < lvl(B, 'crit')) { d *= 2; crit = 1; } } if (o.pk) d *= 1 - lvl(o, 'hide'); if (B && B.pid && !o.pid && o.kg > B.kg) d *= min(1.8, Math.pow(o.kg / B.kg, .15)); if (o.boss && B && !B.pid) d *= .1; if (by) { d *= 1 + by.dmgB; if (by.weak > 0) d *= .82; if (o.pid && B !== o) d *= this.mercy(B, o); }
    let arm = SPECIES[o.sp].armor + (1 - SPECIES[o.sp].armor) * o.arm; if (o.sunder > 0) arm -= .25; d *= 1 - max(-.3, min(.85, arm));
    if (o.block && by && abs(wrap(atan2(by.x - o.x, by.z - o.z) - o.yaw)) < 1.2) d *= 1 - o.block; if (o.dazzle > 0 && kind !== 'tick') { d *= 1.25; o.dazzle = 0; }
    const re = el >= 0 && o.auraT > 0 && o.rxT <= 0 && kind !== 'dot' && kind !== 'refl' && kind !== 're' ? reaction(el, o.aura) : null; if (re) d *= 1 + (re.mul - 1) * (1 + lvl(B, 'core'));
    if (o.ward > 0) { const w = min(o.ward, d); o.ward -= w; d -= w; }
    if (o.pid && B && B !== o) d = this.cushion(B, o, d); if (o.boss && B && B.pid) o.hurtBy.set(B.pid, (o.hurtBy.get(B.pid) || 0) + d); if (o.pk && o.pk.last && d >= o.hp && this.time > (o.lastT ?? -999)) { o.lastT = this.time + 90; d = max(0, o.hp - 1); o.shield = 2; this.mend(o, o.max * .15); this.fx(o.x, o.z, 'area', o.el, r1(o.x), r1(o.z), r1(this.len(o) + 2), 'nova', o.id, 0); }
    if (o.hits && B && B.pid) { const h = o.hits.get(B.pid) || [0, 0]; if (this.time - h[1] > 12) h[0] = 0; h[0] += d; h[1] = this.time; o.hits.set(B.pid, h); }
    o.hp -= d; o.hitT = this.time; if (by) { o.hitBy = B.id; if (B.pid && o.pid) { this.feud.set(B.pid + o.pid, this.time); this.feud.set(o.pid + B.pid, this.time); } if (!o.pid && o.target !== B.id) { o.think = 0; o.provoked = B.id; } }
    this.fx(o.x, o.z, 'hit', o.id, Math.round(d), B ? B.id : 0, kind, el, crit ? 2 : v > 1 ? 1 : v < 1 ? -1 : 0);
    if (by) { let l = by.leech + lvl(B, 'leech'); if (el === EL.wood) l += .1; else if (el === EL.dark) l += .08; else if (el === EL.light) l += .06; if (l && B.hp > 0) this.mend(B, d * l); const rf = o.refl + lvl(o, 'spike'); if (rf && kind !== 'refl' && kind !== 'dot') this.damage(by, d * rf, o, 'refl', { el: o.el }); if (o.thorn && kind === 'bite') this.stamp(by, EL.poison, o, 1); }
    if (o.hp <= 0) { this.kill(o, by, false); return d; } if (re) this.react(o, re, by); else if (el >= 0 && kind !== 'dot' && kind !== 'refl') this.stamp(o, el, by, kind === 'bite' || kind === 'tick' || kind === 're' ? .5 : 1);
    return d;
  },
  /** wild hunters may only gulp down a player who is already badly hurt; players need the other one at half health */
  gulps(B, o) { return !o.pid || o.hp < o.max * (B.pid ? .5 : .28); },
  /** size must matter without making the first scratch deadly: the further apart the two are, the softer the blow */
  mercy(B, o) { if (this.A) return B.bot && !o.bot ? .6 : 1; const r = max(1, B.kg / o.kg); return B.pid ? Math.pow(r, -.2) : Math.pow(r, -.3) * .55 * (B.target === o.id || B.boss ? 1 : .5); },
  /** no single hit, and no quick burst of hits, takes a player from healthy to dead */
  cushion(B, o, d) { if (this.A) return this.budget(o, d, o.max * .3, o.max * .5); const one = o.max * (B.pid ? .38 : .2), all = o.max * (B.pid ? .7 : .3); return this.budget(o, d, one, all); },
  budget(o, d, one, all) { d = min(d, one); if (this.time - (o.budT ?? -9) > 1.7) { o.budT = this.time; o.bud = 0; } d = min(d, max(o.max * .01, all - o.bud)); o.bud += d; return d; },
  mend(o, h) { if (o.hp <= 0) return; if (o.pois > 0) h *= .5; o.hp = min(o.max, o.hp + h); },
  /** leave an element on somebody; p = 1 for skills, .5 for bites */
  stamp(o, el, by, p) {
    o.aura = el; o.auraT = 4; const d = by ? by.dmg : 1, big = by ? min(1, (by.kg / o.kg) * 1.5) : 1;
    if (el === EL.fire) { o.burn = max(o.burn, 2 + 2 * p); o.burnD = max(o.burn > 0 ? o.burnD : 0, d * .13 * (.5 + p)); }
    else if (el === EL.water) o.wet = 5; else if (el === EL.volt) { if (o.shock <= 0) { o.shock = 2.6; o.stun = max(o.stun, .22 * big); if (p === 1) { const n = this.nearest(by || o, o.x, o.z, 8, new Set([o.id])); if (n) { this.fx(o.x, o.z, 'chain', el, [o.id, n.id]); this.damage(n, d * .35, by, 're', { el: -1 }); } } } }
    else if (el === EL.ice) { o.chill = 4; if (o.iceCd <= 0) { o.chillN += p === 1 ? 1 : .5; if (o.chillN >= 4) this.freeze(o, 1.2 * max(.5, big)); } }
    else if (el === EL.poison) { o.pois = 5; o.poisN = min(5, o.poisN + (p === 1 ? 1 : .6)); o.poisD = max(o.poisD, d * .045); } else if (el === EL.metal) { o.sunder = 4; o.burn = max(o.burn, 1.5); o.burnD = max(o.burnD, d * .06); }
    else if (el === EL.earth) { o.heavy = 3; if (p === 1) o.stun = max(o.stun, .3 * big); } else if (el === EL.wind) { o.gust = 2; if (by) { this.shove(o, by.x, by.z, 4 * p * big); by.leaf = 2; } }
    else if (el === EL.wood) { if (p === 1 && o.rootCd <= 0) { o.root = .8 * big; o.rootCd = 4; } } else if (el === EL.dark) { o.weak = 4; if (!o.pid && p === 1 && random() < .3) { o.mode = 'walk'; o.modeT = 1.2; o.tx = o.x + sin(random() * 7) * 9; o.tz = o.z + cos(random() * 7) * 9; } } else if (el === EL.light) o.dazzle = 4;
  },
  freeze(o, t) { o.stun = max(o.stun, t); o.frozen = t; o.chillN = 0; o.iceCd = 5; this.fx(o.x, o.z, 'freeze', o.id, r1(t)); },
  react(o, R, by) {
    if (by) this.quest(this.of(by), 'react');
    o.auraT = 0; o.aura = -1; o.rxT = .7; const B = this.boss(by), d = by ? by.dmg : 1; this.fx(o.x, o.z, 're', o.id, R.a, R.b, r1(R.r || 0), B ? B.id : 0);
    if (R.stun) o.stun = max(o.stun, R.stun); if (R.freeze) this.freeze(o, R.freeze); if (R.root) o.root = max(o.root, R.root); if (R.sunder) o.sunder = max(o.sunder, R.sunder); if (R.burn) { o.burn = 5; o.burnD = max(o.burnD, d * .16 * R.burn); } if (R.heal && B) this.mend(B, B.max * R.heal);
    if (R.r && (R.area || R.pull)) this.each(o.x, o.z, R.r, by || o, (q) => { if (q === o) return; if (R.pull) this.shove(q, o.x, o.z, -9); this.damage(q, d * (R.area || .5), by, 're', { el: R.a }); });
    if (R.chain) { const seen = new Set([o.id]); let c = o; const ids = [o.id]; for (let i = 0; i < R.chain; i++) { c = this.nearest(by || o, c.x, c.z, 11, seen); if (!c) break; seen.add(c.id); ids.push(c.id); } this.fx(o.x, o.z, 'chain', EL.volt, ids); for (const id of ids.slice(1)) { const q = this.ents.get(id); if (q) this.damage(q, d * .8, by, 're', { el: EL.volt }); } }
    if (R.zone) this.addZone(by || o, { vis: 'pool', every: .5, d: .3, dur: R.zone, slow: .6 }, o.x, o.z, max(3, R.r * .7), R.a);
  },
  shove(o, x, z, f) { if (o.stone || o.boss) return; const d = hypot(o.x - x, o.z - z) || 1, X = ((o.x - x) / d) * f, Z = ((o.z - z) / d) * f; o.kx += X; o.kz += Z; if (o.pid && !o.bot) this.ev('push', o.pid, r2(X), r2(Z)); },
  lift(o, v) { if (o.pid && !o.bot) this.ev('lift', o.pid, r1(v)); else if (o.h <= .01) { o.vy = v; o.h = .02; } },
  strike(e, o, d, q, x = e.x, z = e.z, kind = 'skill') { // one skill hit with its push, lift, stun
    if (!this.damage(o, e.dmg * d, e, kind, { el: q.el }) || o.hp <= 0) return; const w = min(1.15, e.kg / o.kg * (e.own ? 3 : 1)), k = w > .25 ? min(1, .35 + w * .65) : w * 2; if (q.kb) this.shove(o, x, z, q.kb * k); if (q.up && w > .2) this.lift(o, q.up * min(1, .5 + w * .5) * .8); if (q.stun && w > .2) o.stun = max(o.stun, q.stun * min(1, w + .25)); if (q.bleed) { o.burn = max(o.burn, q.bleed); o.burnD = max(o.burnD, e.dmg * .12); } if (q.root) o.root = max(o.root, q.root); if (q.slow) o.slow = max(o.slow, .7);
  },
  // ---- biting -----------------------------------------------------------------
  /** where o was at world time w: players hit what they saw, not where it is by now */
  past(o, w) { const h = o.hist; if (!h || !h.length || w >= this.time - .03) return o; w = max(w, this.time - .45); for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= w) { const a = h[i], b = h[i + 1] || o, k = min(1, (w - a.t) / max(.001, (b.t ?? this.time) - a.t)); return { sp: o.sp, k: o.k, r: o.r, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw }; } return h[0] ? { ...h[0], sp: o.sp, k: o.k, r: o.r } : o; },
  /** the bite covers everything from the chest to just past the teeth, not only one point in front */
  biteGap(e, yaw, o) { const L = this.len(e), F = this.frontF(e.sp) * L, s = sin(yaw), c = cos(yaw); let g = 1e9; for (const f of [.3, .7, 1.05]) g = min(g, this.gap(e.x + s * F * f, e.z + c * F * f, o)); return g; },
  bite(e, m = {}) {
    if (e.cd > 0 || e.stun > 0 || e.hp <= 0 || e.burrow) return false; e.shield = 0; const S = SPECIES[e.sp]; e.cd = e.pid && !e.bot ? (.36 + .012 * S.len) * (1 - e.haste) : (e.bot ? .75 + random() * .4 : 1.05 + random() * .5) * (1 - e.haste);
    this.fx(e.x, e.z, 'act', e.id, 'bite'); e.bw = { t: e.pid ? .22 : .001, id: m.id | 0, w: Number.isFinite(m.w) ? m.w : this.time, yaw: Number.isFinite(m.yaw) && abs(wrap(m.yaw - e.yaw)) < 1.5 ? m.yaw : null }; return this.snap(e);
  },
  snap(e) { // one try of the open bite
    const b = e.bw; if (!b) return false; const S = SPECIES[e.sp], L = this.len(e), yaw = b.yaw ?? e.yaw, reach = .15 * L + .6; let best = null, bd = 1e9;
    this.grid.near(e.x, e.z, L * .5 + reach + 14, (o) => { if (!this.foe(e, o)) return; let d = this.biteGap(e, yaw, o); if (e.pid) d = min(d, this.biteGap(e, yaw, this.past(o, b.w))); if (o.id === b.id) d -= .45 + L * .05; if (d < reach && d < bd) { bd = d; best = o; } });
    if (best) { e.bw = null; this.damage(best, e.dmg, e, 'bite'); return true; } if (b.id && b.t > .04) return false; if (!e.pid && S.diet === 'plant' && e.mode === 'hunt') return false;
    const [mx, mz] = this.mouth(e, -L * .06); let c = null; bd = 1e9; if (S.diet === 'meat' || e.pid) this.grid.near(mx, mz, reach + 10, (o) => { if (o.hp > 0 || o.gone || o.meat <= 0) return; const d = this.gap(mx, mz, o); if (d < reach + .7 && d < bd) { bd = d; c = o; } });
    if (c) { const q = min(c.meat, max(c.meat0 * .12, meatOf(e.kg) * .3)); c.meat -= q; if (c.meat <= .01) { c.gone = true; c.rot = min(c.rot, .1); } this.feed(e, q, 'meat'); this.quest(this.of(e), 'meat'); e.bw = null; return true; }
    const p = this.graze(e, mx, mz, reach + .3); if (p) e.bw = null; return p;
  },
  // ---- skills -----------------------------------------------------------------
  cast(e, i, m = {}) {
    const l = SKILLS[e.sp], sk = l && l[i]; if (!sk || e.cds[i] > 0 || e.stun > 0 || e.hp <= 0 || e.burrow) return false; e.shield = 0; e.cds[i] = random() < lvl(e, 'echo') ? .4 : sk.cd * (e.pid ? (1 - lvl(e, 'mind')) * (e.bot ? 1.2 : 1) : 1.9); if (Number.isFinite(m.yaw)) e.yaw = m.yaw;
    const c = { sk, t: 0, k: 0, tid: m.id | 0, el: e.el, seen: new Set() }; e.casts.push(c); this.fx(e.x, e.z, 'sk', e.id, i, r2(e.yaw)); this.advance(e, c, 0); return true;
  },
  advance(e, c, dt) { c.t += dt; while (c.k < c.sk.ops.length && c.sk.ops[c.k].t <= c.t + .001) this.run(e, c, c.sk.ops[c.k++]); return c.k < c.sk.ops.length; },
  target(e, c, r) { const o = c.tid && this.ents.get(c.tid); if (o && this.foe(e, o) && hypot(o.x - e.x, o.z - e.z) < r * 1.3 + 4) return o; return this.nearest(e, e.x + sin(e.yaw) * r * .4, e.z + cos(e.yaw) * r * .4, r * .8); },
  run(e, c, o) {
    const L = this.len(e), v = (q) => q[0] * L + q[1], s = sin(e.yaw), k = cos(e.yaw), el = c.el;
    if (o.op === 'area') this.area(e, e.x + s * (o.f || 0) * L, e.z + k * (o.f || 0) * L, v(o.r), o, el);
    else if (o.op === 'cone') { e.cones.push({ o, n: o.n || 1, t: 0, el, r: v(o.r) }); this.fx(e.x, e.z, 'cone', e.id, el, r1(v(o.r)), o.arc, r2((o.n || 1) * (o.every || .2)), o.vis, o.back ? 1 : 0); }
    else if (o.op === 'rush') e.rush = { ...o, t: o.dur, el, hit: new Set() };
    else if (o.op === 'line') { const yaw = e.yaw + (o.rot || 0), len = v(o.len), w = v(o.w); this.lines.push({ e, o, el, x: e.x, z: e.z, yaw, len, w, t: 0, i: 0, hit: new Set() }); this.fx(e.x, e.z, 'line', el, r1(e.x + sin(yaw) * L * .3), r1(e.z + cos(yaw) * L * .3), r2(yaw), r1(len), r1(w), o.dur, o.vis, o.wide || 1); }
    else if (o.op === 'proj') for (let i = 0; i < o.n; i++) this.shoot(e, o, el, e.yaw + (o.n > 1 ? (o.spread > 6 ? (i / o.n) * o.spread : (i / (o.n - 1) - .5) * o.spread) : 0), c.tid);
    else if (o.op === 'zone') { let x = e.x + s * (o.f || 0) * L, z = e.z + k * (o.f || 0) * L; if (o.seek) { const R = v(o.seek), q = this.target(e, c, R); if (q) { x = q.x; z = q.z; } else { x = e.x + s * R * .5; z = e.z + k * R * .5; } } this.addZone(e, o, x, z, v(o.r), el); }
    else if (o.op === 'rain') { const R = v(o.r), T = this.target(e, c, R), cx = T ? T.x : e.x + s * R * .6, cz = T ? T.z : e.z + k * R * .6; for (let i = 0; i < o.n; i++) this.later.push({ t: i * o.every, fn: () => { let x, z; const q = o.seek && this.nearest(e, cx, cz, R * .9, c.seen); if (q) { if (o.n < 7 || random() < .75) c.seen.add(q.id); x = q.x + q.kx * .1 + sin(q.yaw) * q.v * .3; z = q.z + cos(q.yaw) * q.v * .3; } else { if (c.seen.size) c.seen.clear(); const a = random() * 6.283, d = Math.sqrt(random()) * min(R * .5, 9); x = cx + sin(a) * d; z = cz + cos(a) * d; } const r = v(o.hit); this.fx(x, z, 'rain', el, r1(x), r1(z), r1(r), o.delay, o.vis); this.later.push({ t: o.delay, fn: () => { this.area(e, x, z, r, { ...o, vis: '' }, el); if (o.pool) this.addZone(e, { vis: 'pool', dur: o.pool, every: .5, d: .22 }, x, z, r * .9, el); } }); } }); }
    else if (o.op === 'chain') { const ids = [e.id]; let q = this.target(e, c, v(o.r)); const seen = new Set(); while (q && ids.length <= o.n) { seen.add(q.id); ids.push(q.id); q = this.nearest(e, q.x, q.z, 13, seen); } this.fx(e.x, e.z, 'chain', el, ids); let d = o.d; for (const id of ids.slice(1)) { const q2 = this.ents.get(id); if (q2) this.strike(e, q2, d, { ...o, el }); d *= .9; } }
    else if (o.op === 'buff') { this.buff(e, o); }
    else if (o.op === 'summon') for (let i = 0; i < o.n; i++) { const a = e.yaw + (i - (o.n - 1) / 2) * 1.2, x = e.x + sin(a) * (L * .5 + 1), z = e.z + cos(a) * (L * .5 + 1), g = this.make(o.sp, x, z, 1, { own: e.id, ttl: o.dur, yaw: e.yaw, coat: e.coat, el }); g.max = g.hp = max(g.max, e.max * .25); g.dmg = e.dmg * .3 * (o.mul || 1); g.mode = 'heel'; const q = this.target(e, c, 16); if (q) { g.mode = 'hunt'; g.target = q.id; g.modeT = 6; } this.grid.add(g); }
    else if (o.op === 'orbit') { e.orb = { o, t: o.dur, el, r: v(o.r), acc: 0 }; this.fx(e.x, e.z, 'orbit', e.id, el, o.n, o.dur, r1(v(o.r)), o.vis); }
    else if (o.op === 'blink') { const R = v(o.r); let q = null; if (o.next) { q = this.nearest(e, e.x, e.z, R * .8, c.seen) || this.nearest(e, e.x, e.z, R * .8); } else q = this.target(e, c, R); const x0 = e.x, z0 = e.z; let x = e.x + s * 6, z = e.z + k * 6, yaw = e.yaw; if (q) { c.seen.add(q.id); const d = q.r + this.frontF(e.sp) * L * .9; if (o.next !== undefined && o.next % 2) { x = q.x + cos(q.yaw) * d; z = q.z - sin(q.yaw) * d; } else { x = q.x - sin(q.yaw) * d; z = q.z - cos(q.yaw) * d; } yaw = atan2(q.x - x, q.z - z); } if (this.A) { const p = { x, z }; this.fence(p, 2); x = p.x; z = p.z; } if (this.T.height(x, z) > -1.2) { e.x = x; e.z = z; e.yaw = yaw; } this.fx(x, z, 'blink', e.id, el, r1(x0), r1(z0), r1(e.x), r1(e.z)); if (e.pid) { this.ev('tp', e.pid, r2(e.x), r2(e.z), r2(e.yaw)); const P = this.players.get(e.pid); P.free = this.time + .6; P.hold = this.time + (P.lag || 0); } if (o.d && q) { this.strike(e, q, o.d, { ...o, el }); this.fx(q.x, q.z, 'cone', e.id, el, r1(L * .7 + 1), 1.6, .2, 'cross', 0); } }
    else if (o.op === 'heal') { const R = v(o.r); this.grid.near(e.x, e.z, R, (q) => { if (q.hp > 0 && hypot(q.x - e.x, q.z - e.z) < R && this.ally(e, q)) { this.mend(q, q.max * o.p); this.fx(q.x, q.z, 'heal', q.id); } }); }
    else if (o.op === 'fear') { const R = v(o.r); this.grid.near(e.x, e.z, R, (q) => { if (!this.foe(e, q) || q.kg > e.kg * 1.1 || hypot(q.x - e.x, q.z - e.z) > R) return; q.weak = max(q.weak, o.dur); if (q.pid) q.slow = max(q.slow, o.dur * .45); else this.flee(q, e, o.dur); }); }
  },
  area(e, x, z, r, o, el) {
    if (o.vis) this.fx(x, z, 'area', el, r1(x), r1(z), r1(r), o.vis, e.id, r1((o.in || 0) * r)); const inn = (o.in || 0) * r; this.each(x, z, r, e, (q) => { if (inn && hypot(q.x - x, q.z - z) + q.r < inn) return; this.strike(e, q, o.d, { ...o, el }, x, z); }); this.pop(x, z, r, e);
  },
  shoot(e, o, el, yaw, tid = 0, x = e.x, z = e.z, extra) {
    const L = this.len(e), f = o.from === 'back' ? 0 : this.frontF(e.sp) * L * .8, side = (o.side || 0) * L, y = this.T.height(e.x, e.z) + e.y + max(.25, L * (o.vis === 'wave' || o.vis === 'herd' ? .02 : .2)); x += sin(yaw) * f + cos(yaw) * side; z += cos(yaw) * f - sin(yaw) * side;
    const t = o.home ? (tid && this.ents.get(tid)) || this.nearest(e, x + sin(yaw) * 8, z + cos(yaw) * 8, 16) : null, size = o.size[0] * L + o.size[1]; const s = { id: this.nid++, e, o, el, x, z, y, vx: sin(yaw) * o.sp, vz: cos(yaw) * o.sp, vy: o.vy || 0, t: o.dur, age: 0, size, hit: new Set(), home: t ? t.id : 0, d: o.d, b: o.bounce || 0, ...extra }; this.shots.push(s);
    this.fx(x, z, 'proj', s.id, el, r1(x), r1(y), r1(z), r1(s.vx), r1(s.vy), r1(s.vz), o.dur, r2(size), o.vis, s.home, o.home || 0, o.grav || 0, o.ret ? e.id : 0); return s;
  },
  fly(s, dt) {
    const o = s.o; s.t -= dt; s.age += dt; if (s.home && s.age > (o.vy ? .55 : .05)) { const q = this.ents.get(s.home); if (q && q.hp > 0) { const a = atan2(s.vx, s.vz), b = atan2(q.x - s.x, q.z - s.z), t = max(-o.home * dt, min(o.home * dt, wrap(b - a))), v = hypot(s.vx, s.vz); s.vx = sin(a + t) * v; s.vz = cos(a + t) * v; } }
    if (o.ret && s.age > o.dur * .45) { const e = s.e, b = atan2(e.x - s.x, e.z - s.z), v = hypot(s.vx, s.vz), a = atan2(s.vx, s.vz), t = max(-9 * dt, min(9 * dt, wrap(b - a))); s.vx = sin(a + t) * v; s.vz = cos(a + t) * v; if (!s.back) { s.back = 1; s.hit.clear(); } if (hypot(e.x - s.x, e.z - s.z) < 2 && s.age > o.dur * .6) s.t = 0; }
    const st = 2; for (let i = 0; i < st && s.t > 0; i++) { s.x += (s.vx * dt) / st; s.z += (s.vz * dt) / st; if (o.grav || o.vy) { s.vy -= ((o.grav || 0) * dt) / st; s.y += (s.vy * dt) / st; } const g = this.T.height(s.x, s.z); if (s.y < g + .1) { if (o.grav) { if (s.b > 0) { s.b--; s.y = g + .12; s.vy = abs(s.vy) * .62; } else s.t = min(s.t, 0); } else s.y = g + .3; }
      this.grid.near(s.x, s.z, s.size + 9, (q) => { if (s.t <= 0 || s.hit.has(q.id) || !this.foe(s.e, q) || this.gap(s.x, s.z, q) > s.size) return; if (s.y - this.T.height(q.x, q.z) > this.len(q) * .4 + 1 + s.size) return; s.hit.add(q.id); this.strike(s.e, q, s.d, { ...o, el: s.el }, s.x - s.vx, s.z - s.vz); if (o.hook && q.hp > 0) { const e = s.e, d = max(0, hypot(q.x - e.x, q.z - e.z) - this.frontF(e.sp) * this.len(e) - q.r); this.shove(q, e.x, e.z, -d * 5 * min(1, .3 + e.kg / q.kg)); q.stun = max(q.stun, .45); this.fx(q.x, q.z, 'hook', e.id, q.id, s.el); } if (!o.pierce) s.t = 0; }); }
    if (s.t <= 0) { this.fx(s.x, s.z, 'pend', s.id, r1(s.x), r1(s.y), r1(s.z), s.hit.size ? 1 : 0); if (o.boom) { const L = this.len(s.e); this.area(s.e, s.x, s.z, o.boom[0] * L + o.boom[1], { d: s.hit.size ? .6 : 1.1, vis: 'burst', kb: 5, up: 3 }, s.el); } }
    return s.t > 0;
  },
  addZone(e, o, x, z, r, el) { const q = { id: this.nid++, e, o, x, z, r, el, t: o.dur, acc: 0, yaw: e.yaw }; this.zones.push(q); this.fx(x, z, 'zone', q.id, el, r1(x), r1(z), r1(r), o.dur, o.vis, o.follow ? e.id : 0, o.move ? r2(sin(e.yaw) * o.move) : 0, o.move ? r2(cos(e.yaw) * o.move) : 0); return q; },
  zoneStep(q, dt) {
    const { e, o } = q; q.t -= dt; if (o.follow) { q.x = e.x; q.z = e.z; if (e.hp <= 0) q.t = 0; } if (o.move) { q.x += sin(q.yaw) * o.move * dt; q.z += cos(q.yaw) * o.move * dt; }
    if (o.pull) this.each(q.x, q.z, q.r * 1.5, e, (t) => { const d = hypot(t.x - q.x, t.z - q.z), w = min(1, e.kg / t.kg + .15); if (d > .5) this.shove(t, q.x, q.z, -o.pull * w * dt * 6); });
    q.acc += dt; if (q.acc >= o.every) { q.acc -= o.every; const L = []; this.each(q.x, q.z, q.r, e, (t) => L.push(t)); if (o.strike) { const t = L[floor(random() * L.length)]; if (t) { this.fx(t.x, t.z, 'bolt', q.el, r1(t.x), r1(t.z)); this.strike(e, t, o.d, { el: q.el }, q.x, q.z, 'tick'); } } else for (const t of L) { this.strike(e, t, o.d, { el: q.el, slow: o.slow, root: o.root && t.rootCd <= 0 ? o.root : 0, up: o.up }, q.x, q.z, 'tick'); if (o.root && t.rootCd <= 0) t.rootCd = 1.6; }
      if (o.heal) this.grid.near(q.x, q.z, q.r, (t) => { if (t.hp > 0 && t.hp < t.max && hypot(t.x - q.x, t.z - q.z) < q.r && this.ally(e, t)) { this.mend(t, t.max * o.heal * o.every); if (random() < .4) this.fx(t.x, t.z, 'heal', t.id); } }); }
    if (q.t <= 0) { if (o.end) this.area(e, q.x, q.z, q.r * 1.1, { d: o.end, vis: 'nova', up: 7, kb: 6 }, q.el); this.fx(q.x, q.z, 'zend', q.id); } return q.t > 0;
  },
  buff(e, o) { e.bf = e.bf.filter((b) => !(b.key && b.key === o.key)); e.bf.push({ ...o, t: o.dur }); if (o.big) { e.big = o.big; const p = e.hp / e.max; this.size(e); e.hp = e.max * p; } this.sum(e); },
  sum(e) { e.dmgB = e.arm = e.leech = e.refl = e.block = e.haste = 0; let sp = 1, big = 0; e.burrow = e.stone = e.thorn = e.hide = 0; for (const b of e.bf) { if (b.spd) sp *= b.spd; e.dmgB += b.dmg || 0; e.arm = max(e.arm, b.arm || 0); e.leech += b.leech || 0; e.refl = max(e.refl, b.refl || 0); e.block = max(e.block, b.block || 0); e.haste = max(e.haste, b.haste || 0); if (b.burrow) e.burrow = 1; if (b.hide) e.hide = 1; if (b.thorn) e.thorn = 1; if (b.arm >= .7) e.stone = 1; big = max(big, b.big || 0); } e.spdB = sp; if (big !== e.big) { e.big = big; const p = e.hp / e.max; this.size(e); e.hp = e.max * p; } },
  // ---- every tick --------------------------------------------------------------
  fightStep(e, dt) {
    for (const k of TIMERS) if (e[k] > 0) e[k] = max(0, e[k] - dt); for (let i = 0; i < 3; i++) if (e.cds[i] > 0) e.cds[i] = max(0, e.cds[i] - dt); if (e.auraT > 0 && (e.auraT -= dt) <= 0) e.aura = -1; if (e.el2T > 0 && (e.el2T -= dt) <= 0) e.el2 = -1; e.frozen = max(0, e.frozen - dt); if (e.chill <= 0) e.chillN = 0; if (e.pois <= 0) { e.poisN = 0; e.poisD = 0; } if (e.burn <= 0) e.burnD = 0;
    if (e.bf.length) { let gone = false; for (const b of e.bf) if ((b.t -= dt) <= 0) gone = true; if (gone) { e.bf = e.bf.filter((b) => b.t > 0); this.sum(e); } }
    e.spd = (e.spdB || 1) * (e.slow > 0 ? .55 : 1) * (e.wet > 0 ? .9 : 1) * (1 - .1 * min(4, e.chillN)) * (e.heavy > 0 ? .8 : 1) * (e.leaf > 0 ? 1.15 : 1) * (1 + lvl(e, 'legs')) * (e.root > 0 ? 0 : 1);
    if (e.pid) { if (e.tough > 0) { e.tough -= dt; e.stun = 0; } else if (e.stun > 0) { if ((e.held = (e.held || 0) + dt) > 1) { e.held = 0; e.tough = 2; e.stun = 0; } } else if (e.held) e.held = max(0, e.held - dt * .5); }
    if ((e.burnD || e.poisN) && (e.dotT = (e.dotT || 0) + dt) >= .5) { e.dotT = 0; const by = this.ents.get(e.hitBy), d = (e.burn > 0 ? e.burnD : 0) + (e.pois > 0 ? e.poisD * e.poisN : 0); if (d > 0) { const q = min(d, e.max * (e.pid && !(by && by.pid) ? .012 : .04)); if (e.shield <= 0) { e.hp -= q; if (q > 1) this.fx(e.x, e.z, 'dot', e.id, Math.round(q), e.burn > 0 ? 0 : 1); if (e.hp <= 0) { this.kill(e, by, false); return false; } } } }
    if (e.bw) { e.bw.t -= dt; if (!this.snap(e) && e.bw && e.bw.t <= 0) e.bw = null; }
    if (e.casts.length) { e.casts = e.casts.filter((c) => this.advance(e, c, dt)); if (e.hp <= 0) return false; }
    if (e.cones.length) e.cones = e.cones.filter((c) => { c.t -= dt; if (c.t <= 0) { c.t = c.o.every || .2; c.n--; const yaw = e.yaw + (c.o.back ? PI : 0); this.each(e.x, e.z, c.r, e, (q) => { const d = hypot(q.x - e.x, q.z - e.z), a = abs(wrap(atan2(q.x - e.x, q.z - e.z) - yaw)); if (d > q.r + e.r && a > c.o.arc / 2 + Math.asin(min(1, (q.r + .3) / d))) return; if (d <= q.r + e.r && a > 2) return; this.strike(e, q, c.o.d, { ...c.o, el: c.el }, e.x, e.z, c.n > 0 || c.o.n > 1 ? 'tick' : 'skill'); }); this.pop(e.x + sin(yaw) * c.r * .6, e.z + cos(yaw) * c.r * .6, c.r * .4, e); } return c.n > 0; });
    if (e.orb) { const b = e.orb; b.t -= dt; b.acc += dt; if (b.acc >= .3) { b.acc = 0; this.each(e.x, e.z, b.r + .6, e, (q) => this.strike(e, q, b.o.d, { el: b.el, kb: 2 }, e.x, e.z, 'tick')); } if (b.t <= 0) { e.orb = null; if (b.o.shoot) for (let i = 0; i < b.o.n; i++) this.shoot(e, { op: 'proj', sp: 24, dur: .9, d: b.o.shoot, vis: b.o.vis, size: [.05, .4], home: 5 }, b.el, e.yaw + (i / b.o.n) * 6.283); } }
    if (e.rush) this.rushStep(e, dt); if (e.grab) { const g = e.grab, q = this.ents.get(g.id); g.t -= dt; if (!q || q.hp <= 0 || g.t <= 0) e.grab = null; else { const [mx, mz] = this.mouth(e, q.r * .4); q.stun = max(q.stun, .2); if (!q.pid) { q.x += (mx - q.x) * .5; q.z += (mz - q.z) * .5; } else this.shove(q, e.x, e.z, -2); if ((g.acc += dt) > .25) { g.acc = 0; this.strike(e, q, g.d, { el: e.el }, e.x, e.z, 'tick'); } } }
    return e.hp > 0;
  },
  rushStep(e, dt) {
    const r = e.rush; r.t -= dt; if (r.d) { const L = this.len(e), [mx, mz] = this.mouth(e, 0), pad = .1 * L + .5; this.grid.near(e.x, e.z, L * .6 + 12, (o) => { if (!e.rush || r.hit.has(o.id) || !this.foe(e, o)) return; if (min(this.gap(mx, mz, o), this.gap((mx + e.x) / 2, (mz + e.z) / 2, o), r.pierce ? this.gap(e.x, e.z, o) : 9) > pad) return; r.hit.add(o.id);
      if (!e.own && o.kg * SWALLOW <= e.kg && SPECIES[e.sp].diet === 'meat' && !o.own && this.gulps(e, o)) { this.damage(o, 1, e, 'bite'); return; } this.strike(e, o, r.d, { ...r, el: r.el }); this.fx(o.x, o.z, 'area', r.el, r1(o.x), r1(o.z), r1(L * .25 + .8), 'impact', e.id, 0); if (r.grab && o.hp > 0 && o.kg < e.kg * 3) { e.grab = { id: o.id, t: r.grab, d: r.d2, acc: 0 }; this.fx(o.x, o.z, 'sp', e.id, r.grab); }
      if (!r.pierce) { e.rush = null; e.v *= .4; if (e.pid) this.ev('stop', e.pid); } }); this.pop(mx, mz, .6, e); }
    if (e.rush && r.t <= 0) e.rush = null;
  },
  mask(e) { let m = 0; if (e.burn > 0) m |= S.FIRE; if (e.wet > 0) m |= S.WATER; if (e.shock > 0) m |= S.VOLT; if (e.chillN > 0) m |= S.ICE; if (e.pois > 0) m |= S.POISON; if (e.sunder > 0) m |= S.METAL; if (e.heavy > 0) m |= S.EARTH; if (e.gust > 0) m |= S.WIND; if (e.root > 0) m |= S.WOOD; if (e.weak > 0) m |= S.DARK; if (e.dazzle > 0) m |= S.LIGHT; if (e.frozen > 0) m |= S.FROZEN; if (e.dmgB > 0) m |= S.RAGE; if (e.arm > 0 || e.block || e.shield > 0) m |= S.WARD; if (e.hide) m |= S.HIDE; if (e.burrow) m |= S.BURROW; if (e.own) m |= S.GHOST; if (e.spdB > 1.05) m |= S.HASTE; if (e.refl) m |= S.REFLECT; if (e.big) m |= S.BIG; if (e.el2 >= 0) m |= S.DUAL; if (e.thorn) m |= S.THORN; if (e.boss) m |= S.BOSS; return m; },
};
export { ELEMENTS };
