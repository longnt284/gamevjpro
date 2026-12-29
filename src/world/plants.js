// Mesozoic flora: conifers, tree ferns, cycads, ginkgos, horsetails. There was no grass yet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREE, FOOD, biome, hash, rng } from './terrain.js';
import { wind } from './land.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI, min, max, floor, hypot } = Math;

/** a leaf card that bends along its length; aW = how much the wind moves it */
function card(P, N, U, W, I, o, az, el, L, w, bend, seg, sway, roll = 0, bush = 0) {
  const d = V(sin(az), 0, cos(az)), s0 = V(cos(az), 0, -sin(az)), base = P.length / 3; let p = o.clone(), a = el;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, dir = d.clone().multiplyScalar(cos(a)).addScaledVector(V(0, 1, 0), sin(a)), up = V(0, 1, 0).multiplyScalar(cos(a)).addScaledVector(d, -sin(a)), s = s0.clone().multiplyScalar(cos(roll)).addScaledVector(up, sin(roll)), nn = up.clone().multiplyScalar(cos(roll)).addScaledVector(s0, -sin(roll)); if (nn.y < 0) nn.negate(); nn.lerp(V(0, 1, 0), .35).addScaledVector(d, .25 * bush).normalize();
    for (const k of [-1, 1]) { P.push(p.x + s.x * w * .5 * k, p.y + s.y * w * .5 * k, p.z + s.z * w * .5 * k); N.push(nn.x, nn.y, nn.z); U.push(k * .5 + .5, t); W.push(sway * t * t, .45 + .55 * t); } p = p.clone().addScaledVector(dir, L / seg); a -= bend / seg;
  }
  for (let i = 0; i < seg; i++) { const q = base + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
}
const pack = (f) => { const P = [], N = [], U = [], W = [], I = []; f((...a) => card(P, N, U, W, I, ...a)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); return g; };
function trunk(rows, sides = 8, lean = 0) { const P = [], N = [], U = [], W = [], I = []; rows.forEach(([y, r], i) => { for (let j = 0; j <= sides; j++) { const a = (j / sides) * 2 * PI, f = i === 0 ? 1 + .22 * sin(a * 5) : 1; P.push(cos(a) * r * f + lean * y * y, y, sin(a) * r * f); N.push(cos(a), .1, sin(a)); U.push((j / sides) * 2, y * .45); W.push(0, i ? 1 : .5); } if (i) for (let j = 0; j < sides; j++) { const p = (i - 1) * (sides + 1) + j, q = p + sides + 1; I.push(p, q, p + 1, p + 1, q, q + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); return g; }
const bough = (seed, rows) => { const R = rng(seed); return pack((c) => rows(c, R)); };
export const SHAPES = {
  // monkey puzzle: bare trunk under an umbrella of boughs
  [TREE.araucaria]: { tex: 'conifer', h: 19, w: 13, trunk: trunk([[-.6, .72], [.5, .5], [6, .4], [13, .28], [18, .1]], 8), leaf: bough(3, (c, R) => { for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) c(V(0, 10.8 + k * 1.2, 0), i * .7 + k * .5 + R() * .3, .5 - k * .02 + R() * .25, 6.2 - k * .62, 4.8 - k * .4, 1.15, 2, .35, (R() - .5) * .8, 1); c(V(0, 16.6, 0), 0, 1.5, 2.6, 2.4, 0, 1, .2); c(V(0, 16.6, 0), 1.6, 1.5, 2.6, 2.4, 0, 1, .2); }), tint: 0xb9c6a0 },
  // tall cone-shaped conifer
  [TREE.redwood]: { tex: 'conifer', h: 24, w: 11, trunk: trunk([[-.8, .95], [.6, .58], [8, .4], [17, .24], [23.5, .06]], 9), leaf: bough(5, (c, R) => { for (let k = 0; k < 15; k++) { const y = 4.2 + k * 1.24, L = (5.9 - k * .34) * (.85 + R() * .3); for (let i = 0; i < 6; i++) c(V(0, y + R() * .7, 0), i * 1.047 + k * .55 + R() * .3, .1 + R() * .15, L, L * .92, .75, 2, .3, (R() - .5) * 1.1, 1); } c(V(0, 21.6, 0), .3, 1.55, 3, 2, 0, 1, .2); c(V(0, 21.6, 0), 1.87, 1.55, 3, 2, 0, 1, .2); }), tint: 0x9fb48c },
  [TREE.treefern]: { tex: 'treefern', h: 7.4, w: 8, trunk: trunk([[-.4, .34], [.4, .24], [3, .2], [5.3, .26]], 7, .012), leaf: bough(7, (c, R) => { for (let i = 0; i < 15; i++) c(V(.33, 5.15, 0), i * 2.4, .85 - (i % 3) * .28 + R() * .15, 4 + R() * .6, 1.75, 1.75 + R() * .3, 4, .55, 0); }), tint: 0xffffff },
  [TREE.cycad]: { tex: 'cycad', h: 2.9, w: 4.2, trunk: trunk([[-.3, .38], [.3, .33], [.95, .29], [1.25, .14]], 7), leaf: bough(9, (c, R) => { for (let i = 0; i < 17; i++) c(V(0, 1.1, 0), i * 2.4, 1.2 - (i / 17) * .95 + R() * .1, 2 + R() * .35, .62, 1.05, 3, .22, 0); }), tint: 0xffffff },
  [TREE.ginkgo]: { tex: 'ginkgo', h: 11, w: 8.5, trunk: trunk([[-.5, .5], [.4, .33], [4, .26], [8, .12], [10, .04]], 7), leaf: bough(11, (c, R) => { for (let i = 0; i < 46; i++) { const a = R() * 6.28, y = 3.6 + R() * 6, r = (1 - Math.abs(y - 6) / 5.4) * 3 * R() ** .5; c(V(sin(a) * r, y, cos(a) * r).addScaledVector(V(sin(a), 0, cos(a)), -1), a, .35 + R() * .5, 2.5, 2.5, .4, 1, .4, (R() - .5) * 2.4, 1); } }), tint: 0xffffff },
};
const small = {
  fern: bough(21, (c, R) => { for (let i = 0; i < 7; i++) c(V(0, -.03, 0), i * .9 + R() * .3, 1.02 + R() * .2, 1.05 + R() * .25, .48, 1.35, 3, .28, 0); }), horsetail: bough(23, (c) => { for (let i = 0; i < 2; i++) c(V(0, -.05, 0), i * PI / 2, PI / 2 - .02, 1.5, 1.15, .05, 2, .2); }),
};
const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = [1.7, 2.9, 5.1].reduce((a, f, q) => a + sin(v.x * f + q * 3) * sin(v.y * f * 1.3 + q) * cos(v.z * f + q * 5) * (.24 / (q + 1)), 1); v.multiplyScalar(k); v.y *= .72; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); g.setAttribute('aW', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2).fill(0).map((_, i) => (i % 2 ? .55 + .45 * min(1, max(0, p.getY(i >> 1) + .6)) : 0)), 2)); return g; };

// plants between the camera and the player dissolve, so a tiny animal in deep fern stays visible
const CLEAR = `if (uEye.w > 0.) { vec3 ab = uEye.xyz - cameraPosition; float lt = clamp(dot(vWP - cameraPosition, ab) / dot(ab, ab), 0., 1.05); float dd = length(vWP - cameraPosition - ab * lt); float hole = uEye.w * mix(.55, 1., lt); float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dd < hole && lt < 1.02 && smoothstep(hole * .45, hole, dd) < dz) discard; }`;
function foliage(tex, tint, { leaf = true, trans = .5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: leaf ? .78 : .95, side: leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leaf ? .42 : 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind); s.vertexShader = 'attribute vec2 aW; varying float vAO; varying vec3 vTint; uniform float uT, uWind; uniform vec4 uFocus; varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vAO = aW.y; vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float isc = length(instanceMatrix[1].xyz); float ph = uT * (1.1 + uWind) + ip.x * .13 + ip.z * .11; vec2 g = vec2(sin(ph) + .5 * sin(ph * 2.3 + position.y), cos(ph * .83) + .4 * sin(ph * 2.9 + position.x)) * aW.x * (.35 + uWind * 1.15); 
      vec3 off = vec3(g.x, -abs(g.x) * .3, g.y); ${leaf ? 'vec2 dv = ip.xz - uFocus.xy; float dl = length(dv); float ps = smoothstep(uFocus.w, uFocus.w * .25, dl) * step(isc * 1.2, uFocus.z); off += vec3(dv.x / (dl + .01), -1.1, dv.y / (dl + .01)) * ps * aW.x * 2.4;' : ''} transformed += (transpose(mat3(instanceMatrix)) * off) / (isc * isc); vWP = (instanceMatrix * vec4(transformed, 1.)).xyz; vTint = vec3(1.) + (vec3(fract(ip.x * 7.13), fract(ip.z * 5.77), fract(ip.x * 3.1 + ip.z)) - .5) * vec3(.42, .26, .22);`);
    s.fragmentShader = 'varying float vAO; varying vec3 vTint, vWP; uniform float uWet; uniform vec4 uEye;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', CLEAR).replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= vTint * ${leaf ? 'mix(.22, .88, vAO * vAO)' : 'mix(.42, 1., vAO)'} * (1. - uWet * .2);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * (1. - uWet * .42);')
      .replace('#include <normal_fragment_begin>', leaf ? 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <lights_fragment_end>', leaf ? `#include <lights_fragment_end>\n #if NUM_DIR_LIGHTS > 0\n { float bk = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (pow(bk, 3.) * .55 + .10) * ${trans.toFixed(2)} * vAO; }\n #endif` : '#include <lights_fragment_end>');
  }; m.customProgramCacheKey = () => 'fol' + leaf + trans; if (leaf) { m.shadowSide = THREE.DoubleSide; } return m;
}
class Batch { // an instanced mesh that is refilled as the camera moves
  constructor(scene, parts, cap, shadow) { this.cap = cap; this.n = 0; this.meshes = parts.map(([g, m]) => { const x = new THREE.InstancedMesh(g, m, cap); x.frustumCulled = false; x.castShadow = shadow; x.receiveShadow = true; x.count = 0; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; }); for (let i = 1; i < this.meshes.length; i++) this.meshes[i].instanceMatrix = this.meshes[0].instanceMatrix; }
  begin() { this.n = 0; } put(x, y, z, s, rot, sy = s) { if (this.n >= this.cap) return; const a = this.meshes[0].instanceMatrix.array, o = this.n++ * 16, c = cos(rot) * s, d = sin(rot) * s; a[o] = c; a[o + 1] = 0; a[o + 2] = -d; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = d; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; }
  end() { for (const m of this.meshes) { m.count = this.n; m.visible = this.n > 0; } this.meshes[0].instanceMatrix.needsUpdate = true; }
}
export class Plants {
  constructor(scene, terrain, plants, tex, renderer) {
    this.T = terrain; this.trees = plants.trees; this.food = plants.food; this.eaten = new Set(); this.pos = V(1e9, 0, 0); this.fpos = V(1e9, 0, 0); this.tex = tex; this.near = 95; this.fernR = 58; this.density = 1; this.scale = 1;
    const bark = foliage(tex.bark, 0xffffff, { leaf: false }); this.types = {};
    for (const [k, s] of Object.entries(SHAPES)) { const lm = foliage(tex[s.tex], s.tint); this.types[k] = { near: new Batch(scene, [[s.trunk, bark], [s.leaf, lm]], 420, true), far: null, s, bark, lm }; }
    const rock = foliage(tex.rock, 0xffffff, { leaf: false }); rock.map = tex.rock; const rg = rockGeo(); { const p = rg.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + p.getZ(i) * .6) * .5; u[i * 2 + 1] = (p.getY(i) + p.getZ(i) * .4) * .5; } rg.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } this.rocks = new Batch(scene, [[rg, rock]], 480, true);
    const log = trunk([[0, .34], [2, .3], [5, .24], [7, .2]], 8).rotateZ(PI / 2).translate(3.5, .16, 0); this.logs = new Batch(scene, [[log, bark]], 200, true);
    this.fern = new Batch(scene, [[small.fern, foliage(tex.fern, 0xffffff)]], 5200, false); this.horse = new Batch(scene, [[small.horsetail, foliage(tex.horsetail, 0xffffff)]], 1800, false);
    // food plants: a brighter tint and visible fruit
    const fruit = (pts, r) => mergeGeometries(pts.map(([x, y, z, k = 1]) => new THREE.IcosahedronGeometry(r * k, 1).scale(1, 1.25, 1).translate(x, y, z))); const fm = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: .35, emissive: c, emissiveIntensity: e }); const ring = (n, r, y, q = 0) => Array.from({ length: n }, (_, i) => [sin((i / n) * 6.283 + q) * r, y + .06 * sin(i * 5), cos((i / n) * 6.283 + q) * r]);
    this.foods = [new Batch(scene, [[small.fern, foliage(tex.fern, 0xe8ff9a)], [fruit([...ring(6, .24, .22), ...ring(4, .1, .34, .5)], .055), fm(0xff5a36, .25)]], 300, true), new Batch(scene, [[SHAPES[TREE.cycad].trunk, bark], [SHAPES[TREE.cycad].leaf, foliage(tex.cycad, 0xf0ffb0)], [fruit([[0, 1.42, 0, 1.5], ...ring(6, .17, 1.24)], .085), fm(0xf08a24, .22)]], 160, true), new Batch(scene, [[SHAPES[TREE.ginkgo].trunk.clone().scale(.6, .42, .6), bark], [SHAPES[TREE.ginkgo].leaf.clone().scale(.6, .42, .6), foliage(tex.ginkgo, 0xffe98a)], [fruit([...ring(9, 1.35, 2.2), ...ring(8, 1.1, 3.1, .3), ...ring(5, .6, 3.7)], .11), fm(0xffb52e, .3)]], 110, true)];
    this.renderer = renderer; this.impostors(scene);
  }
  /** far trees are pictures of the near ones, taken once at load */
  impostors(scene) {
    const R = this.renderer, keys = Object.keys(this.types), W = 256, H = 512, rt = new THREE.WebGLRenderTarget(W * keys.length, H, { colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType }), sc = new THREE.Scene(); const old = R.toneMapping, cc = R.getClearColor(new THREE.Color()).clone(), ca = R.getClearAlpha(), ac = R.autoClear; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.setClearColor(0x4a5a34, 0); R.clear(); R.autoClear = false; this.rt = rt;
    keys.forEach((k, i) => {
      const { s } = this.types[k], cam = new THREE.OrthographicCamera(-s.w / 2, s.w / 2, s.h, 0, .1, 100); cam.position.set(0, 0, 40); const mk = (g, t, c, at) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: t }, c: { value: new THREE.Color(c) } }, vertexShader: 'attribute vec2 aW; varying vec2 u; varying float a; varying vec3 n; void main(){ u = uv; a = aW.y; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform sampler2D t; uniform vec3 c; varying vec2 u; varying float a; varying vec3 n; void main(){ vec4 q = texture2D(t, u); if (q.a < ${at}) discard; gl_FragColor = vec4(q.rgb * c * mix(.42, 1., a) * (.72 + .4 * n.y), 1.); }` })); sc.add(m); return m; };
      const a = mk(s.trunk, this.tex.bark, 0xffffff, '-1.'), b = mk(s.leaf, this.tex[s.tex], s.tint, '.35'); rt.viewport.set(i * W, 0, W, H); rt.scissor.set(i * W, 0, W, H); rt.scissorTest = true; R.setRenderTarget(rt); R.render(sc, cam); sc.remove(a, b);
      const g = new THREE.PlaneGeometry(s.w, s.h).translate(0, s.h / 2, 0), uv = g.attributes.uv; for (let j = 0; j < 4; j++) uv.setX(j, (uv.getX(j) * .98 + .01 + i) / keys.length); const m = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .28, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `vec3 ip = instanceMatrix[3].xyz; vec2 tc = normalize(cameraPosition.xz - ip.xz); float is = length(instanceMatrix[1].xyz); float ic = instanceMatrix[0][0] / is, id = -instanceMatrix[0][2] / is; vec2 w = vec2(tc.y, -tc.x) * position.x; vec3 transformed = vec3(w.x * ic - w.y * id, position.y, w.x * id + w.y * ic);`).replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * vec3(0., 1., 0.);'); }; m.customProgramCacheKey = () => 'imp';
      this.types[k].far = new Batch(scene, [[g, m]], 1400, false); this.types[k].far.meshes[0].receiveShadow = false;
    }); R.setRenderTarget(null); R.toneMapping = old; R.setClearColor(cc, ca); R.autoClear = ac;
  }
  setEaten(id, back) { back ? this.eaten.delete(id) : this.eaten.add(id); this.dirty = true; }
  /** fade out trees that stand between the camera and the player is not needed: the camera keeps clear of trunks */
  update(cam, focus, size) {
    const far = 620, q = 1; if (this.pos.distanceTo(cam) > 7 || this.dirty) {
      this.pos.copy(cam); this.dirty = false; const n2 = (this.near * q) ** 2; for (const t of Object.values(this.types)) { t.near.begin(); t.far.begin(); } this.rocks.begin(); this.logs.begin();
      for (const t of this.trees) { const dx = t.x - cam.x, dz = t.z - cam.z, d = dx * dx + dz * dz; if (d > far * far) continue; if (t.ty === TREE.rock) { if (d < 200 * 200) this.rocks.put(t.x, t.y - .15 * t.s, t.z, t.s, t.rot); } else if (t.ty === TREE.log) { if (d < 150 * 150) this.logs.put(t.x, t.y, t.z, t.s, t.rot); } else { const y = this.types[t.ty]; if (d < n2 * (t.ty === TREE.cycad ? .4 : 1)) y.near.put(t.x, t.y, t.z, t.s, t.rot); else if (t.ty !== TREE.cycad || d < 170 * 170) y.far.put(t.x, t.y, t.z, t.s, t.rot); } }
      for (const t of Object.values(this.types)) { t.near.end(); t.far.end(); } this.rocks.end(); this.logs.end();
      this.foods.forEach((b) => b.begin()); for (const f of this.food) { if (this.eaten.has(f.id)) continue; const d = hypot(f.x - cam.x, f.z - cam.z); if (d < [70, 120, 190][f.ty] * q) this.foods[f.ty].put(f.x, f.y, f.z, f.s * [1.05, .8, 1][f.ty], f.rot); } this.foods.forEach((b) => b.end());
    }
    if (this.fpos.distanceTo(focus) > 5 || this.fs !== size) { this.fs = size; this.fpos.copy(focus); this.scatter(focus, size); }
  }
  scatter(c, size) {
    // undergrowth: denser and closer for small animals, sparser and wider for giants
    const k = size > 7 ? 2.1 : size > 3.6 ? 1.7 : size > 2 ? 1.25 : 1, st = (1.55 * k) / this.density, R = this.fernR * (size > 3.6 ? 1.35 : 1), i0 = floor((c.x - R) / st), i1 = floor((c.x + R) / st), j0 = floor((c.z - R) / st), j1 = floor((c.z + R) / st), T = this.T; this.fern.begin(); this.horse.begin(); const ks = k * 1000 | 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const h1 = hash(i, j, 11 + ks), x = (i + hash(i, j, 12)) * st, z = (j + hash(i, j, 13)) * st, d = hypot(x - c.x, z - c.z); if (d > R || (d > R * .55 && h1 > 1.55 - d / R)) continue; const y = T.height(x, z); if (y < -.35) continue; const b = this.bio(x, z), s = hash(i, j, 14);
      if (y < .9) { if (h1 < .4 * (1 - b.dry * .7)) this.horse.put(x, y - .05, z, .75 + s * .8, h1 * 40); continue; } if (T.slope(x, z) > .65) continue; const dens = (.2 + b.forest * .62 + b.wet * .35) * (1 - b.dry * .82) * (1 - b.ash); if (h1 > dens) continue; if (b.wet > .5 && s < .3) this.horse.put(x, y - .05, z, .8 + s * 1.2, h1 * 40); else this.fern.put(x, y, z, .55 + s * .95, h1 * 60, (.5 + s * .9) * (k > 1.5 ? 1.25 : 1));
    } this.fern.end(); this.horse.end();
  }
  bio(x, z) { const k = (floor(x / 6) + 300) * 1000 + floor(z / 6) + 300, m = (this.bc ??= new Map()); let v = m.get(k); if (!v) m.set(k, (v = biome(floor(x / 6) * 6 + 3, floor(z / 6) * 6 + 3))); return v; }
}
