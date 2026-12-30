// What keeps a life on the island interesting: mutations to choose, small quests, kill streaks and island-wide events.
// Mixed into Sim, so it runs only on the host. Players hear of it through their own snapshot and through world().
import { SPECIES, IDS, NEED, kgOf, meatOf } from './data.js'; import { ELEMENTS } from './elements.js'; import { clamp } from './world/terrain.js';
const { sin, cos, hypot, min, max, random, floor, PI } = Math, rnd = (a, b) => a + random() * (b - a), pickOf = (a) => a[floor(random() * a.length)], r1 = (v) => Math.round(v * 10) / 10;
/** v = strength per level */
export const PERKS = {
  fang: { name: 'Răng sắc', v: .1, max: 3, about: 'Mọi đòn mạnh thêm 10%' }, hide: { name: 'Da dày', v: .08, max: 3, about: 'Nhận ít hơn 8% sát thương' }, heart: { name: 'Tim khỏe', v: .14, max: 3, about: 'Máu tối đa thêm 14%' },
  legs: { name: 'Chân nhanh', v: .06, max: 3, about: 'Chạy nhanh thêm 6%' }, leech: { name: 'Khát máu', v: .05, max: 3, about: 'Hút lại 5% sát thương gây ra' }, mind: { name: 'Phản xạ', v: .1, max: 3, about: 'Chiêu hồi nhanh hơn 10%' },
  belly: { name: 'Dạ dày lớn', v: .15, max: 3, about: 'Ăn gì cũng lớn nhanh thêm 15%' }, core: { name: 'Lõi nguyên tố', v: .2, max: 3, about: 'Khắc hệ và phản ứng mạnh thêm 20%' }, crit: { name: 'Đòn hiểm', v: .09, max: 3, about: '9% cơ hội đánh đau gấp đôi' },
  regen: { name: 'Tái tạo', v: .007, max: 3, about: 'Hồi máu liên tục, cả khi đang đánh' }, echo: { name: 'Vọng chiêu', v: .1, max: 3, about: '10% cơ hội chiêu hồi ngay' }, spike: { name: 'Vảy gai', v: .1, max: 3, about: 'Dội lại 10% sát thương' }, last: { name: 'Bất khuất', v: 1, max: 1, about: 'Thoát chết một lần mỗi 90 giây' },
};
export const PLACES = [['Núi Lửa', -240, -290], ['Hồ Trung Tâm', 70, 60], ['Rừng Lá Kim', -330, 60], ['Đầm Lầy', -120, 400], ['Cao Nguyên Đá', 330, -330], ['Hồ Nam', 330, 300]];
export const EVENTS = { crystal: 'Mưa tinh thể', boss: 'Trùm nguyên tố', storm: 'Bão nguyên tố' };
export const lvl = (e, k) => (e && e.pk && e.pk[k] ? e.pk[k] * PERKS[k].v : 0);

export const Saga = {
  // ---- mutations: two in every tier, more for a grown ruler, one from every boss and every third quest -------------
  mark(P) { const e = P.e, T = SPECIES[e.sp].tier, n = (T - 1) * 2 + (e.g >= 1 ? 2 : e.g >= .5 ? 1 : 0) + (T === 4 ? floor(e.apex * 6) : 0); if (n > P.mk) { P.tk += n - P.mk; P.mk = n; } },
  offer(P) { if (P.of || P.tk <= 0) return; const l = Object.keys(PERKS).filter((k) => !(this.A && k === 'belly') && (P.pk[k] || 0) < PERKS[k].max); if (!l.length) { P.tk = 0; return; } P.of = []; while (P.of.length < 3 && l.length) P.of.push(l.splice(floor(random() * l.length), 1)[0]); },
  perk(P, i) { const k = P.of && P.of[i | 0]; if (!k) return; P.of = null; P.tk--; P.pk[k] = (P.pk[k] || 0) + 1; this.size(P.e); if (k === 'heart') this.mend(P.e, P.e.max * .15); this.ev('perk', P.e.id, k, P.pk[k]); },
  /** growth that is not food: quests, streaks, crystals */
  bonus(P, part) { const T = SPECIES[P.e.sp].tier; this.feed(P.e, NEED[T] * part * (T === 4 ? .8 : 1), 'bonus'); },
  // ---- quests -------------------------------------------------------------------------------------------------------
  /** [kind, done, needed, detail] */
  newQuest(P) {
    const herb = SPECIES[P.e.sp].diet === 'plant', T = SPECIES[P.e.sp].tier, has = new Set(P.q.map((q) => q[0])), near = PLACES.map((p, i) => [i, hypot(p[1] - P.e.x, p[2] - P.e.z)]).filter((p) => p[1] > 120 && p[1] < 480);
    const l = [['plant', herb ? 10 : 5], ['magic', 3], ['react', 4], ['el', 2, floor(random() * ELEMENTS.length)], ['live', 90], ...(herb ? [['kill', 3]] : [['swallow', 5], ['meat', 6], ['kill', 4]]), ...(T > 1 ? [['big', 1]] : []), ...(near.length ? [['go', 1, pickOf(near)[0]]] : [])].filter((q) => !has.has(q[0])); const q = pickOf(l); P.q.push([q[0], 0, q[1], q[2] ?? 0]);
  },
  quest(P, k, arg, n = 1) { if (!P || !P.q) return; for (const q of P.q) if (q[0] === k && (k !== 'el' && k !== 'go' || q[3] === arg)) { q[1] = min(q[2], q[1] + n); if (q[1] >= q[2] && !q.done) { q.done = 1; P.qn++; this.ev('quest', P.pid, q[0], q[3], P.qn); if (P.qn % 3 === 0) P.tk++; this.later.push({ t: .05, fn: () => { P.q = P.q.filter((o) => o !== q); if (!P.dead) this.bonus(P, .14); this.newQuest(P); } }); } } },
  of(e) { const b = this.boss(e); return b && b.pid ? this.players.get(b.pid) : null; },
  /** a player brought o down: streaks, bounties and quests; plant eaters grow from winning too */
  prize(P, o) {
    P.streak = this.time - (P.streakT ?? -99) < 14 ? P.streak + 1 : 1; P.streakT = this.time; if (P.streak > 1) this.ev('streak', P.pid, P.streak); const S = SPECIES[o.sp]; if (!S.tier) return; this.quest(P, 'kill'); this.quest(P, 'el', o.el); if (o.kg > P.e.kg * 1.3) this.quest(P, 'big');
    const top = o.pid && this.players.size > 1 && [...this.players.values()].every((q) => q.e === o || q === P || q.e.kg <= o.kg); if (top) { this.ev('bounty', P.name, this.players.get(o.pid)?.name || ''); this.bonus(P, .2); }
    const v = meatOf(o.kg) * (.22 + .08 * min(5, P.streak - 1) + (this.isle?.k === 'storm' && o.el === this.isle.el ? .5 : 0)); this.feed(P.e, min(v, NEED[SPECIES[P.e.sp].tier] * .3), 'bonus');
  },
  // ---- island events -------------------------------------------------------------------------------------------------
  sagaStep(dt) {
    for (const P of this.players.values()) {
      if (P.dead) continue; const e = P.e; while (P.q.length < 3) this.newQuest(P); if (this.tick % 20 === 0) { this.quest(P, 'live'); for (const q of P.q) if (q[0] === 'go') { const p = PLACES[q[3]]; if (hypot(p[1] - e.x, p[2] - e.z) < 75) this.quest(P, 'go', q[3]); } } this.mark(P); this.offer(P); const g = lvl(e, 'regen'); if (g && e.hp > 0) e.hp = min(e.max, e.hp + e.max * g * dt);
      for (const [id, q] of this.gems) if (hypot(q.x - e.x, q.z - e.z) < e.r + 1.6 + this.len(e) * .2) { this.gems.delete(id); this.ev('gem', id, e.id, q.el); this.quest(P, 'gem'); for (let i = 0; i < 3; i++) e.cds[i] = max(0, e.cds[i] - 2); this.mend(e, e.max * .06); this.bonus(P, .045); }
    }
    for (const [id, q] of this.gems) if ((q.t -= dt) <= 0) { this.gems.delete(id); this.ev('gem', id, 0, q.el); }
    const I = this.isle; if (!I) { if ((this.isleT -= dt) <= 0) this.startEvent(); return; }
    I.t -= dt; if (I.k === 'crystal' && I.n > 0 && (I.acc += dt) > 1.1) { I.acc = 0; I.n--; const a = random() * 2 * PI, d = Math.sqrt(random()) * I.r, x = I.x + sin(a) * d, z = I.z + cos(a) * d; if (this.T.height(x, z) > -.3) { const el = I.n % ELEMENTS.length; this.fx(x, z, 'rain', el, r1(x), r1(z), 1.6, 1, 'gem'); this.later.push({ t: 1, fn: () => this.drop(x, z, el) }); } }
    if (I.k === 'boss') { const b = this.ents.get(I.id); if (!b || b.hp <= 0) return this.endEvent(); I.x = b.x; I.z = b.z; } if (I.t <= 0) this.endEvent();
  },
  drop(x, z, el) { if (this.gems.size > 60) return; this.gems.set(this.nid++, { x: r1(x), z: r1(z), el, t: 80 }); this.gemsNew = 1; },
  startEvent(k) {
    const ps = [...this.players.values()].filter((p) => !p.dead); if (!ps.length) { this.isleT = 5; return; } const P = pickOf(ps), at = this.spot(P.e.x, P.e.z, 55, 110); if (!at) { this.isleT = 3; return; } k ||= ['crystal', 'boss', 'storm'][this.isleN++ % 3]; const [x, z] = at;
    if (k === 'crystal') this.isle = { k, x, z, el: -1, t: 75, all: 75, r: 32, n: 22, acc: 0 };
    else if (k === 'storm') { let el = floor(random() * ELEMENTS.length); if (el === this.stormEl) el = (el + 1) % ELEMENTS.length; this.stormEl = el; this.isle = { k, x: 0, z: 0, el, t: 70, all: 70 }; }
    else { // a boss always fits whoever is around: one tier above them, with enough health for a real fight
      const near = ps.filter((p) => hypot(p.e.x - x, p.e.z - z) < 260), T = max(...near.map((p) => SPECIES[p.e.sp].tier)), pool = IDS.filter((s) => SPECIES[s].tier === min(4, T + 1)), sp = pickOf(pool), el = floor(random() * ELEMENTS.length), dmg = near.reduce((a, p) => a + p.e.dmg, 0);
      const e = this.make(sp, x, z, 1, { el, boss: 1, huge: .4, hx: x, hz: z, hurtBy: new Map() }); e.hpX = clamp((dmg * 46) / e.max, .05, 4); this.size(e); e.hp = e.max; this.isle = { k, x, z, el, t: 160, all: 160, id: e.id, sp };
    }
    this.ev('isle', k, this.isle.el, r1(x), r1(z), this.isle.sp || '');
  },
  endEvent() { const I = this.isle; if (!I) return; this.isle = null; this.isleT = 60; if (I.k === 'boss') { const b = this.ents.get(I.id); if (b && b.hp > 0) { b.gone = true; this.ents.delete(b.id); this.fx(b.x, b.z, 'puff', b.el, b.x, b.z); } } this.ev('isleEnd', I.k); },
  /** everybody who took part is paid */
  loot(o) { const l = []; for (const [pid, d] of o.hurtBy) { const P = this.players.get(pid); if (!P || d < o.max * .03) continue; l.push(P.name); P.tk++; if (!P.dead) this.bonus(P, .3); this.quest(P, 'boss'); } for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI, d = 3 + this.len(o) * .5 + random() * 3; this.drop(o.x + sin(a) * d, o.z + cos(a) * d, o.el); } if (l.length) this.ev('slain', o.sp, l.slice(0, 4).join(', ')); },
  /** bosses guard their ground and care only about players */
  bossMind(e) {
    let t = null, bd = 48; for (const P of this.players.values()) { if (P.dead || P.e.hide || P.e.burrow) continue; const d = hypot(P.e.x - e.hx, P.e.z - e.hz); if (d < bd) { bd = d; t = P.e; } } if (t) { e.mode = 'hunt'; e.target = t.id; e.modeT = 3; e.angry = 1; return; }
    if (hypot(e.x - e.hx, e.z - e.hz) > 12) return this.go(e, 'walk', 4, e.hx, e.hz); e.hp = min(e.max, e.hp + e.max * .01); this.go(e, 'idle', 2);
  },
  world() { const I = this.isle; return { ...(this.A && { a: this.arenaWorld() }), i: I ? [I.k, Math.round(I.x), Math.round(I.z), I.el, Math.round(I.t), I.all, I.id || 0, I.sp || ''] : null, n: Math.round(max(0, this.isleT)), g: [...this.gems].map(([id, q]) => [id, q.el, q.x, q.z]) }; },
};
