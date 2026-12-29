import test from 'node:test'; import assert from 'node:assert/strict';
import { Terrain, plant } from '../src/world/terrain.js'; import { Sim, F } from '../src/sim.js'; import { SPECIES, NEED, kgOf } from '../src/data.js';
const T = new Terrain(), P = plant(T); const run = (s, t) => { for (let i = 0; i < t * 20; i++) s.step(.05); };
const lone = () => { const s = new Sim(T, plant(T)); s.populate = () => {}; const p = s.join('a', { name: 'A', diet: 'meat', state: { x: 20, z: 200 } }); p.e.shield = 0; return [s, p]; };
test('map is the same everywhere and plants stand on land', () => { assert.ok(P.trees.length > 1500); assert.equal(plant(T).trees[100].x, P.trees[100].x); assert.ok(P.food.every((f) => f.y > .5)); });
test('the big swallow the small, equals must fight', () => {
  const [s, p] = lone(); const e = p.e; e.yaw = 0; const a = s.make('lizard', e.x, e.z + .6, 1); s.step(.05); a.x = e.x; a.z = e.z + .6; s.grid.clear(); for (const o of s.ents.values()) s.grid.add(o); assert.ok(s.bite(e)); assert.equal(a.hp, 0); assert.ok(p.xp > 0);
  const b = s.make('compy', e.x, e.z + .9, 0, { yaw: 0 }); s.grid.add(b); e.cd = 0; assert.ok(s.bite(e)); assert.ok(b.hp > 0 && b.hp < b.max);
});
test('eating leads to evolution and the choice is checked', () => { const [s, p] = lone(); s.feed(p.e, NEED[1] + 1, 'meat'); assert.ok(p.ready); s.evolve(p, 'rex'); assert.equal(p.e.sp, 'compy'); s.evolve(p, 'raptor'); assert.equal(p.e.sp, 'raptor'); assert.equal(p.ready, false); });
test('players can eat players, and come back one tier lower', () => {
  const [s, p] = lone(); const q = s.join('b', { name: 'B', diet: 'plant', state: { x: 20, z: 201, sp: 'pachy', g: .1, line: ['psitta', 'pachy'] } }); q.e.shield = 0; p.e.sp = 'rex'; p.e.max = 0; s.size(p.e); p.e.yaw = 0; p.e.x = 20; p.e.z = 200 - 3.6; s.grid.clear(); s.grid.add(p.e); s.grid.add(q.e);
  assert.ok(s.bite(p.e)); assert.ok(q.dead); assert.equal(p.kills, 1); s.time += 3; s.input('b', { t: 'respawn' }); assert.equal(q.e.sp, 'psitta'); assert.equal(q.dead, 0);
});
test('hunger kills slowly', () => { const [s, p] = lone(); p.hunger = 0; run(s, 30); assert.ok(p.e.hp < p.e.max); run(s, 50); assert.ok(p.dead); });
test('a cheating client cannot teleport', () => { const [s, p] = lone(); run(s, 1); const x = p.e.x; s.input('a', { t: 'm', n: p.life, d: [x + 400, p.e.z, 0, 0, 5, 0] }); assert.ok(Math.abs(p.e.x - x) < 60); });
test('a populated world stays healthy for five minutes', () => {
  const s = new Sim(T, plant(T)); const p = s.join('a', { name: 'A', diet: 'meat' }); const t0 = performance.now(); for (let i = 0; i < 6000; i++) { s.step(.05); if (p.dead) { s.time += 3; s.input('a', { t: 'respawn' }); } p.hunger = p.water = 80; if (i % 2 === 0) s.snapshot('a'); s.drain(); }
  const ms = (performance.now() - t0) / 6000; console.log('tick ms', ms.toFixed(3), 'animals', s.ents.size); assert.ok(ms < 4); assert.ok(s.ents.size > 25 && s.ents.size < 200); for (const e of s.ents.values()) assert.ok(Number.isFinite(e.x + e.z + e.v + e.hp), e.sp);
});
test('every skill works for bots and players', () => { for (const sp of Object.keys(SPECIES)) if (SPECIES[sp].skill) { const [s, p] = lone(); p.e.sp = sp; p.e.max = 0; s.size(p.e); p.e.hp = p.e.max; p.e.yaw = 0; const o = s.make('allo', p.e.x, p.e.z + (SPECIES[sp].skill === 'smash' ? -3.5 : SPECIES[sp].len * .27 + 1.4), .5, { yaw: 0 }); s.act = () => {}; s.step(.05); s.input('a', { t: 'skill', yaw: 0 }); assert.ok(p.e.scd > 0, sp); run(s, 1.5); if (!['dash', 'call', 'terror', 'pounce'].includes(SPECIES[sp].skill)) assert.ok(o.hp < o.max || SPECIES[sp].skill === 'charge', sp); } });

test('new arrivals are shielded, and friends of a room start close together', () => { const [s, p] = lone(); const q = s.join('b', { name: 'B', diet: 'plant', near: true }); assert.ok(Math.hypot(q.e.x - p.e.x, q.e.z - p.e.z) < 60); s.damage(q.e, 5, p.e, 'bite'); assert.equal(q.e.hp, q.e.max); run(s, 6); s.damage(q.e, 5, p.e, 'area'); assert.ok(q.e.hp < q.e.max); });
test('a herbivore can reach the top on plants alone', () => { const [s, p] = lone(); p.e.sp = 'trike'; p.e.max = 0; s.size(p.e); let n = 0; while (p.e.g < 1 && n++ < 60) s.feed(p.e, 32, 'plant'); assert.ok(n < 30, String(n)); });
test('a friend starts close by, and a move from their earlier world is ignored', () => { const [s, p] = lone(); run(s, 1); const q = s.join('b', { name: 'B', near: true }), d = () => Math.hypot(q.e.x - p.e.x, q.e.z - p.e.z); assert.ok(d() <= 41); s.input('b', { t: 'm', n: 0, d: [q.e.x + 200, q.e.z, 0, 0, 5, 0] }); assert.ok(d() <= 41); });
