// One place that hides whether the world runs here or on a friend's machine.
import { Sim } from './sim.js'; import { Net, MAX } from './net/net.js'; import { SEATS } from './arena.js';
const ONLY = new URLSearchParams(location.search).get('net') || undefined; // tests can force one way of meeting
export class Session {
  constructor(terrain, plants, on) {
    this.T = terrain; this.P = plants; this.on = on; this.sim = null; this.info = null; this.last = null; this.t = 0; this.acc = 0; this.net = new Net({ host: (id) => this.rehost(id), message: (id, m) => this.message(id, m), left: (id) => { this.sim?.leave(id); this.full?.delete(id); }, peer: () => this.on.room(), version: () => this.on.version() });
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); let t0 = performance.now(); w.onmessage = () => { const n = performance.now(), d = Math.min(.5, (n - t0) / 1000); t0 = n; this.tick(d * (globalThis.slow ?? 1)); };
  }
  start(info, mode, code) { this.stop(); this.info = info; this.mode = mode; this.last = info.state ? { ...info.state } : null; this.seen = null; this.net.name = info.name; this.live = true; this.shared = false; this.t = info.time ?? 0; this.boot(); if (mode !== 'solo') { this.world = 1; this.net.open(code || this.common() + 1, { only: ONLY }); } this.on.room(); }
  common() { return this.info.arena ? 'dau-truong-' : 'the-gioi-'; }
  stop() { this.live = false; this.sim = null; this.net.close(); }
  boot() { this.sim = new Sim(this.T, this.P, this.t, { arena: this.info.arena, restore: this.seen }); for (const f of this.P.food) f.left = 1; this.sim.join(this.net.id, { ...this.info, state: this.last || undefined }); this.on.reset(); this.acc = 0; }
  rehost(id) { if (!this.live) return; if (this.net.isHost) { this.boot(); this.on.note(this.net.peers.size ? 'Chủ phòng rời đi, bạn giữ phòng tiếp' : 'Bạn đang ở một mình, thế giới vẫn chạy'); } else { if (this.mode === 'room' && !this.shared && this.last) { const { x, z, ...l } = this.last; this.last = l; } /* first meeting: start next to friends */ this.shared = true; this.sim = null; this.joined = 0; this.askT = 0; this.on.reset(); this.on.note('Đã vào thế giới của ' + (this.net.peers.get(id)?.name || 'người chơi khác')); } this.on.room(); }
  message(id, m) {
    if (this.sim && this.net.isHost) {
      if (m.k === 'join') { if ([...this.sim.players.values()].filter((p) => !p.bot).length >= (this.info.arena ? SEATS : MAX) && !this.sim.players.has(id)) return this.net.send(id, { k: 'full' }); if (!this.sim.players.has(id)) this.on.note((String(m.i?.name || 'Bạn mới').slice(0, 16)) + ' vừa vào đảo'); this.sim.join(id, m.i || {}); this.net.send(id, { k: 'init', eaten: [...this.sim.eaten.keys()] }); }
      else if (m.k === 'in') this.sim.input(id, m.m || {}); else if (m.k === 'chat') this.say(this.sim.players.get(id)?.name, m.s, id);
    } else if (id === this.net.host) {
      if (m.k === 's') { this.t = m.w; this.joined = performance.now(); this.state(m); this.on.snapshot(m); } else if (m.k === 'ev') this.on.events(m.e); else if (m.k === 'board') { if (m.w && m.w.a) this.seen = { a: m.w.a, b: m.b }; this.on.board(m.b, m.w); } else if (m.k === 'chat') this.on.chat(m.n, m.s); else if (m.k === 'init') this.on.eaten(m.eaten);
      else if (m.k === 'full') { if (this.mode === 'public') { this.world++; this.on.note('Thế giới này đầy, chuyển sang thế giới ' + this.world); this.net.open(this.common() + this.world); this.boot(); } else { this.on.note('Phòng đã đủ ' + MAX + ' người, bạn đang chơi một mình'); this.net.close(); this.mode = 'solo'; this.boot(); } }
    }
  }
  state(s) { const m = s.me; this.last = { ...(m.mid && { mid: m.mid, sc: m.sc, ds: m.ds, as: m.as }), pk: m.pk, tk: m.tk, mk: m.mk, qn: m.qn, el: m.el, sp: m.sp, g: m.g, apex: m.ap, xp: m.xp, kills: m.ki, line: m.li, hunger: m.hu, water: m.wa, hp: m.dd ? .5 : m.hp / m.mx, x: m.x, z: m.z }; }
  send(m) { if (!this.live) return; if (this.sim) this.sim.input(this.net.id, m); else this.net.send(this.net.host, { k: 'in', m }); }
  chat(s) { if (this.sim) this.say(this.info.name, s, this.net.id); else this.net.send(this.net.host, { k: 'chat', s }); }
  say(n, s) { s = String(s || '').slice(0, 120); if (!s || !n) return; this.on.chat(n, s); this.net.all({ k: 'chat', n, s }); }
  tick(d) {
    if (!this.live) return; const S = this.sim;
    if (!S) { this.askT = (this.askT || 0) - d; const quiet = performance.now() - this.joined > 2500; if (quiet && this.askT <= 0) { this.askT = 1.5; this.net.send(this.net.host, { k: 'join', i: { ...this.info, state: this.last } }); } return; }
    this.acc += d; let n = 0; while (this.acc >= .05 && n++ < 10) { this.acc -= .05; try { S.step(.05); } catch (e) { console.error(e); } } if (!n) return; this.t = S.time; const me = this.net.id, ev = S.drain(); if (ev.length) { this.on.events(ev); for (const [id, P] of S.players) if (id !== me && !P.bot) { const l = ev.filter((v) => !v.p || Math.hypot(v.p[0] - P.e.x, v.p[1] - P.e.z) < 130); if (l.length) this.net.send(id, { k: 'ev', e: l }); } } // people far away need not hear of every scratch
    const s = S.snapshot(me); if (s) { this.state(s); this.on.snapshot(s); } this.k = (this.k || 0) + 1; if (this.k % 2 === 0) for (const [id, P] of S.players) if (id !== me && !P.bot) { const q = S.snapshot(id); if (q) this.net.send(id, { k: 's', ...q }); }
    if (this.k % 20 === 0 || S.boardNow) { S.boardNow = 0; const b = S.board(), w = S.world(); this.on.board(b, w); this.net.all({ k: 'board', b, w }); }
  }
}
