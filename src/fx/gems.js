// Crystals lying on the island and the column of light over an island event.
import * as THREE from 'three'; import { ELEMENTS } from '../elements.js'; import { css } from '../ui/icons.js';
const MAX = 72, O = new THREE.Object3D(), C = new THREE.Color();
export class Gems {
  constructor(scene, T) {
    this.T = T; this.l = []; this.seen = new Map(); const g = new THREE.OctahedronGeometry(.42, 0); g.scale(.62, 1.25, .62); this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .0, roughness: .12, metalness: .1, flatShading: true }), MAX);
    this.m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .75;'); };
    // soft light: brightest where the wall of the tube faces you, gone at the edges, at the top and when you stand in it
    const p = new THREE.CylinderGeometry(.6, 1, 1, 14, 1, true); p.translate(0, .5, 0);
    this.b = new THREE.InstancedMesh(p, new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexShader: 'varying float h, d; varying vec3 n, v, c; void main() { h = position.y; c = instanceColor; vec4 q = modelViewMatrix * instanceMatrix * vec4(position, 1.); d = -q.z; v = normalize(-q.xyz); n = normalize((modelViewMatrix * instanceMatrix * vec4(position.x, 0., position.z, 0.)).xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float h, d; varying vec3 n, v, c; void main() { float f = pow(max(dot(normalize(n), normalize(v)), 0.), 2.6), g = (1. - h) * (1. - h) * smoothstep(0., .03, h + .02); gl_FragColor = vec4(c * f * g * smoothstep(2., 9., d), 1.); }' }), MAX + 1);
    for (const m of [this.m, this.b]) { m.count = 0; m.frustumCulled = false; for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, C.set('#fff')); scene.add(m); }
  }
  /** l = [[id, element, x, z]] */
  set(l) { const now = performance.now(), old = this.seen; this.seen = new Map(); this.l = l.slice(0, MAX); for (const q of this.l) this.seen.set(q[0], old.get(q[0]) || now); }
  take(id) { this.l = this.l.filter((q) => q[0] !== id); }
  clear() { this.l = []; this.isle = null; }
  update(t, cam, isle) {
    let i = 0, k = 0; const now = performance.now(); for (const [id, el, x, z] of this.l) { const d = Math.hypot(x - cam.x, z - cam.z); if (d > 170) continue; const y = Math.max(this.T.height(x, z), 0), s = Math.min(1, (now - this.seen.get(id)) / 350) * (1 + Math.min(1.6, d / 45)); O.position.set(x, y + .85 + Math.sin(t * 2 + id) * .14, z); O.rotation.set(0, t * 1.4 + id, .16); O.scale.setScalar(s); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); this.m.setColorAt(i++, C.set(css(el))); O.position.y = y; O.rotation.set(0, 0, 0); O.scale.set(.32 * s, 6, .32 * s); O.updateMatrix(); this.b.setMatrixAt(k, O.matrix); this.b.setColorAt(k++, C.set(css(el)).multiplyScalar(.45)); }
    if (isle && isle[0] !== 'storm') { const [, x, z, el] = isle, d = Math.hypot(x - cam.x, z - cam.z), y = Math.max(this.T.height(x, z), 0); O.position.set(x, y - 1, z); O.rotation.set(0, 0, 0); O.scale.set(2.2 + d * .008, 95, 2.2 + d * .008); O.updateMatrix(); this.b.setMatrixAt(k, O.matrix); this.b.setColorAt(k++, C.set(el >= 0 ? css(el) : css(Math.floor(t * .8) % ELEMENTS.length)).multiplyScalar(Math.min(.55, .12 + d / 220))); }
    this.m.count = i; this.b.count = k; for (const m of [this.m, this.b]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}

/** the wall of light around the arena: follows the ground, faint from afar, bright where you come close */
export class Wall {
  constructor(scene, T) {
    this.T = T; const n = (this.n = 144), p = new Float32Array((n + 1) * 6), h = new Float32Array((n + 1) * 2), u = new Float32Array((n + 1) * 2), idx = []; for (let i = 0; i <= n; i++) { h[i * 2 + 1] = 1; u[i * 2] = u[i * 2 + 1] = i / n; if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('h', new THREE.BufferAttribute(h, 1)); g.setAttribute('u', new THREE.BufferAttribute(u, 1)); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, .55, .12) }, me: { value: new THREE.Vector3() }, q: { value: 1 } }, vertexShader: 'attribute float h, u; varying float H, U; varying vec3 w; void main() { H = h; U = u; w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float t, q; uniform vec3 c, me; varying float H, U; varying vec3 w;
      void main() { float a = U * 72., y = H * 7.; vec2 g = abs(fract(vec2(a + floor(y) * .5, y)) - .5); float line = smoothstep(.44, .5, max(g.x, g.y)), d = distance(w.xz, me.xz), near = exp(-d * d / 130.), run = pow(.5 + .5 * sin(U * 40. - t * 2. + H * 5.), 6.); float base = exp(-H * 16.) * 1.3 + exp(-H * 3.5) * .16, k = base + near * (line * .75 + .1) * (1. - H) + line * run * .1 * (1. - H); gl_FragColor = vec4(c * k * q, 1.); }` })); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m);
  }
  update(t, me, a, el) {
    this.m.visible = !!a; if (!a) return; const U = this.m.material.uniforms; U.t.value = t; U.me.value.copy(me); U.c.value.set(a[0] === 'fight' && a[1] <= 60 ? '#ff4a24' : '#ffa53a'); const key = a[2] + '|' + a[3] + '|' + a[4]; if (key === this.key) return; this.key = key; const p = this.g.attributes.position; for (let i = 0; i <= this.n; i++) { const w = (i / this.n) * 6.28319, x = a[2] + Math.sin(w) * a[4], z = a[3] + Math.cos(w) * a[4], y = Math.max(this.T.height(x, z), 0) - .25; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x, y + 12, z); } p.needsUpdate = true;
  }
}
