// The five minute arena: eight full-grown dinosaurs in a ring, points for kills, a ranking at the end, then the next match.
// Mixed into Sim; does anything only when the world was opened with { arena }. Empty places are filled by machine fighters that follow the same rules as people.
import { SPECIES, IDS, hpOf, dmgOf } from './data.js'; import { ELEMENTS } from './elements.js'; import { lvl } from './saga.js'; import { clamp } from './world/terrain.js';
const { sin, cos, hypot, min, max, random, floor, PI, atan2 } = Math, rnd = (a, b) => a + random() * (b - a), pickOf = (a) => a[floor(random() * a.length)], r1 = (v) => Math.round(v * 10) / 10;
export const SEATS = 8, FIGHT = 300, READY = 6, REST = 20, LAST = 60, R0 = 62, R1 = 40, KG = 8000, BACK = 3;
export const SITES = [['Đồng Trống', -220, -60], ['Chân Cao Nguyên', -40, -180], ['Bìa Rừng Lá Kim', -380, 20], ['Bãi Ven Biển', 0, -400]];
export const FIGHTERS = IDS.filter((s) => SPECIES[s].tier > 2).sort((a, b) => SPECIES[b].tier - SPECIES[a].tier);
const NAMES = ['Răng Cưa', 'Mắt Lửa', 'Sấm Đêm', 'Vuốt Thép', 'Đá Tảng', 'Gió Ngược', 'Chùy Đen', 'Nanh Trắng', 'Hàm Sắt', 'Bão Muộn', 'Sừng Gãy', 'Tro Tàn'];
/** all fighters weigh the same here; this keeps the character of a species (tough or sharp) and evens out the sum, corrected by what tools/arena.mjs measured */
export const TUNE = { rex: .72, spino: .8, giga: .9, trike: 1.12, brachio: 1.12, theri: .76, carno: 1.08, allo: 1.12, cryo: 1.01, bary: 1.27, utah: 1.05, para: .98, stego: .95, anky: 1.24, styra: 1.22, iguan: 1.03, amarga: 1.17 };
const even = (sp) => { const S = SPECIES[sp]; return Math.sqrt(1.45 / ((S.hp * S.dmg) / (1 - S.armor))) * (TUNE[sp] || 1); };

export const Arena = {
  arenaInit(o) { const w = o.restore && o.restore.a; this.A = w ? { ph: w[0], t: w[1], id: w[5], n: w[6], site: w[7], r: w[4], gem: 4, perk: 60 } : { ph: 'ready', t: READY, id: 1 + floor(random() * 1e9), n: 1, site: floor(random() * SITES.length), r: R0, gem: 4, perk: 60 }; this.place(); if (w) for (const b of o.restore.b) if (b[12]) this.robot({ name: b[1], hero: b[3], sc: b[9], ds: b[10], as: b[11], kills: b[5] }); },
  place() { const s = SITES[this.A.site]; this.A.x = s[1]; this.A.z = s[2]; },
  arenaSize(e) { e.kg = KG * (1 + (e.big || 0)) ** 3; const m = hpOf(e.sp, e.kg) * 2.3 * even(e.sp) * (1 + lvl(e, 'heart')); if (e.max) e.hp *= m / e.max; e.max = m; e.dmg = dmgOf(e.sp, e.kg) * even(e.sp); },
  /** keeps everybody inside the ring; returns true when something was pushed back */
  fence(e, pad = 1) { const A = this.A, dx = e.x - A.x, dz = e.z - A.z, d = hypot(dx, dz), R = A.r - pad; if (d <= R) return false; e.x = A.x + (dx / d) * R; e.z = A.z + (dz / d) * R; return true; },
  door(i, n) { const A = this.A; for (let k = 0; k < 20; k++) { const a = (i / n) * 2 * PI + (k ? rnd(-.35, .35) : 0), r = A.r * (k ? rnd(.5, .85) : .74), x = A.x + sin(a) * r, z = A.z + cos(a) * r; if (this.T.height(x, z) > .5 && this.T.slope(x, z) < .8) return [x, z]; } return [A.x, A.z]; },
  /** the emptiest of a dozen places */
  quiet() { let b = null, bs = -1; for (let i = 0; i < 14; i++) { const p = this.door(random() * 9, 9); let m = 99; for (const P of this.players.values()) if (P.e && !P.dead) m = min(m, hypot(P.e.x - p[0], P.e.z - p[1])); if (m > bs) { bs = m; b = p; } } return b; },
  enter(P, at, shield) {
    const A = this.A, old = P.e; if (old) { old.gone = true; this.ents.delete(old.id); } const [x, z] = at; P.pk = P.pk || {}; const e = (P.e = this.make(P.hero, x, z, 1, { pid: P.pid, bot: P.bot ? 1 : 0, shield, f: 32, coat: P.coat, el: P.el, pk: P.pk, yaw: atan2(A.x - x, A.z - z), hits: new Map(), age0: 9 })); e.gcd = rnd(1, 3); P.dead = 0; P.hunger = P.water = 100; P.age = 3; P.life = (P.life || 0) + 1; P.mt = this.time; this.grid.add(e); this.boardNow = 1; return e;
  },
  /** called instead of the ordinary arrival */
  arenaJoin(pid, info) {
    const st = info.state || {}, A = this.A, same = st.mid === A.id; const P = { pid, name: String(info.name || 'Vô danh').slice(0, 16), xp: 0, kills: same ? st.kills | 0 : 0, sc: same ? clamp(st.sc | 0, 0, 999) : 0, ds: same ? st.ds | 0 : 0, as: same ? st.as | 0 : 0, life: 1 + floor(random() * 1e6), ready: false, line: [], hero: FIGHTERS.includes(info.hero) ? info.hero : 'rex', el: Number.isInteger(info.el) && ELEMENTS[info.el] ? info.el : 0, coat: (info.coat | 0) % 6, pk: same && st.pk ? { ...st.pk } : {}, tk: same ? 0 : 1, mk: 99, q: [], qn: 0, of: null, streak: 0, spree: 0 };
    this.players.set(pid, P); this.seats(); this.enter(P, this.quiet(), A.ph === 'fight' ? 4 : 1); this.ev('join', P.name); return P;
  },
  robot(o = {}) { const used = new Set([...this.players.values()].flatMap((p) => [p.name, p.hero, p.el])), free = (l) => { const f = l.filter((q) => !used.has(q)); return pickOf(f.length ? f : l); }; const pid = 'bot' + this.nid++, P = { pid, bot: 1, name: o.name || free(NAMES), hero: o.hero || free(FIGHTERS), el: free(ELEMENTS.map((_, i) => i)), coat: floor(random() * 6), xp: 0, kills: o.kills | 0, sc: o.sc | 0, ds: o.ds | 0, as: o.as | 0, life: 1, line: [], pk: {}, tk: 1, mk: 99, q: [], qn: 0, of: null, streak: 0, spree: 0 }; this.players.set(pid, P); this.enter(P, this.quiet(), 2); return P; },
  /** people first: machines leave when somebody comes and return when somebody goes */
  seats() { const l = [...this.players.values()], bots = l.filter((p) => p.bot).sort((a, b) => a.sc - b.sc); let n = l.length; while (n > SEATS && bots.length) { const b = bots.shift(); b.e.gone = true; this.ents.delete(b.e.id); this.players.delete(b.pid); n--; } while (n++ < SEATS) this.robot(); },
  ranking() { return [...this.players.values()].sort((a, b) => b.sc - a.sc || b.kills - a.kills || a.ds - b.ds); },
  /** somebody fell: points for the winner, for everyone who helped, and a little more for bringing down the leader */
  fell(P, K, o) {
    const A = this.A, X = A.t <= LAST ? 2 : 1, top = this.ranking()[0]; P.ds++; const was = P.spree; P.spree = 0; P.back = this.time + BACK; if (A.ph !== 'fight') return;
    if (K && K !== P) { const lead = top === P && P.sc > 0, v = (3 + (lead ? 2 : 0)) * X; K.sc += v; K.spree++; this.mend(K.e, K.e.max * (K.bot ? .12 : .3)); for (let i = 0; i < 3; i++) K.e.cds[i] = max(0, K.e.cds[i] - 2); this.ev('point', K.pid, v, 1); if (lead) this.ev('crown', K.name, P.name); if (K.spree > 2) this.ev('spree', K.name, K.spree, K.pid); else if (was > 2 && !lead) this.ev('spree', K.name, 0, K.pid, P.name); }
    for (const [pid, [d, t]] of o.hits) { const Q = this.players.get(pid); if (Q && Q !== K && Q !== P && this.time - t < 12 && d > o.max * .15) { Q.sc += X; Q.as++; this.ev('point', pid, X, 0); } } this.boardNow = 1;
  },
  arenaStep(dt) {
    const A = this.A, was = A.t; A.t -= dt; if (this.tick % 20 === 0) this.seats();
    if (A.ph === 'ready') { for (const P of this.players.values()) P.e.shield = 1.5; if (A.t <= 0) { A.ph = 'fight'; A.t = FIGHT; this.ev('arena', 'fight', A.site); this.boardNow = 1; } }
    else if (A.ph === 'fight') {
      A.r = A.t > LAST ? R0 : max(R1, R0 - (LAST - A.t) * 1.1); if (was > LAST && A.t <= LAST) this.ev('arena', 'last', A.site); if ((A.gem -= dt) <= 0) { A.gem = 6; if (this.gems.size < 7) { const a = random() * 7, d = Math.sqrt(random()) * A.r * .85; this.drop(A.x + sin(a) * d, A.z + cos(a) * d, floor(random() * ELEMENTS.length)); } } if ((A.perk -= dt) <= 0) { A.perk = 60; for (const P of this.players.values()) P.tk++; }
      if (A.t <= 0) { A.ph = 'end'; A.t = REST; for (const e of this.ents.values()) if (e.own) e.ttl = 0; this.shots = []; this.zones = []; this.ev('arena', 'end', A.site); this.boardNow = 1; }
    } else if (A.t <= 0) this.arenaNext();
    for (const P of this.players.values()) {
      const e = P.e; if (P.dead) { if (this.time > P.back) this.enter(P, this.quiet(), 3); continue; } if (this.fence(e) && !e.bot && this.tick % 4 === 0) this.ev('wall', e.pid);
      this.offer(P); if (P.bot && P.of) this.perk(P, floor(random() * P.of.length)); const g = lvl(e, 'regen'); if (this.time - e.hitT > 5) e.hp = min(e.max, e.hp + e.max * .035 * dt); if (g) e.hp = min(e.max, e.hp + e.max * g * dt);
      for (const [id, q] of this.gems) if (hypot(q.x - e.x, q.z - e.z) < e.r + 2.4) { this.gems.delete(id); this.ev('gem', id, e.id, q.el); this.mend(e, e.max * .22); for (let i = 0; i < 3; i++) e.cds[i] = max(0, e.cds[i] - 3); }
    }
    for (const [id, q] of this.gems) if ((q.t -= dt) <= 0 || hypot(q.x - A.x, q.z - A.z) > A.r) { this.gems.delete(id); this.ev('gem', id, 0, q.el); }
  },
  arenaNext() {
    const A = this.A; A.ph = 'ready'; A.t = READY; A.id = 1 + floor(random() * 1e9); A.n++; A.site = (A.site + 1) % SITES.length; A.r = R0; A.gem = 4; A.perk = 60; this.place(); for (const e of [...this.ents.values()]) { e.gone = true; this.ents.delete(e.id); } this.gems.clear(); this.shots = []; this.zones = []; this.lines = []; this.later = []; this.feud.clear(); for (const id of [...this.eaten.keys()]) { this.eaten.delete(id); this.ev('plant', id, 1); }
    for (const [pid, P] of [...this.players]) if (P.bot) this.players.delete(pid); for (const P of this.players.values()) { P.kills = P.sc = P.ds = P.as = P.spree = P.streak = 0; P.pk = {}; P.of = null; P.tk = 1; if (P.next) P.hero = P.next; if (P.nextEl !== undefined) P.el = P.nextEl; } let n = SEATS - this.players.size; while (n-- > 0) this.robot(); let i = 0; const l = [...this.players.values()].sort(() => random() - .5); this.grid.clear(); for (const P of l) this.enter(P, this.door(i++, l.length), 2); this.ev('arena', 'ready', A.site); this.boardNow = 1;
  },
  choose(P, m) { if (FIGHTERS.includes(m.sp)) P.next = m.sp; if (Number.isInteger(m.el) && ELEMENTS[m.el]) P.nextEl = m.el; },
  // ---- machine fighters -----------------------------------------------------------------------------------------------
  duel(e) {
    const A = this.A; if (A.ph !== 'fight') { if (e.modeT <= 0) { const p = this.door(random() * 9, 9); this.go(e, 'walk', rnd(2, 5), p[0], p[1]); } return; }
    const low = e.hp < e.max * .32, cur = e.mode === 'hunt' && this.ents.get(e.target); if (e.mode === 'dash' && e.modeT > 0) return; let g = null, gd = low ? 45 : e.hp < e.max * .65 ? 24 : 9; for (const q of this.gems.values()) { const d = hypot(q.x - e.x, q.z - e.z); if (d < gd) { gd = d; g = q; } } if (g) return this.go(e, 'dash', min(5, gd / 6 + .6), g.x, g.z);
    if (low && !e.ran) { e.ran = 1; const p = this.quiet(); return this.go(e, 'dash', 3.5, p[0], p[1]); }
    const lead = this.ranking()[0]; let b = null, bs = 0; for (const P of this.players.values()) { const o = P.e; if (P.dead || o === e || o.hide || o.burrow || o.shield > .5) continue; const d = hypot(o.x - e.x, o.z - e.z), n = (o.hunted || 0) - (cur === o ? 1 : 0); if (n >= (P.bot ? 3 : 2)) continue; let s = 1 / (12 + d); s *= 1.5 - .7 * (o.hp / o.max); s /= 1 + n * .45; if (cur === o) s *= 1.35; if (e.hitBy === o.id && this.time - e.hitT < 4) s *= 1.4; if (P === lead && P.sc > 5) s *= 1.15; if (s > bs) { bs = s; b = o; } }
    if (b) { e.mode = 'hunt'; e.target = b.id; e.modeT = 3; } else if (e.modeT <= 0) { const p = this.quiet(); this.go(e, 'dash', 3, p[0], p[1]); }
  },
  arenaWorld() { const A = this.A; return [A.ph, r1(max(0, A.t)), A.x, A.z, r1(A.r), A.id, A.n, A.site]; },
};
