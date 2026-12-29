// Crystals lying on the island and the column of light over an island event.
import * as THREE from 'three'; import { ELEMENTS } from '../elements.js'; import { css } from '../ui/icons.js';
const MAX = 72, O = new THREE.Object3D(), C = new THREE.Color();
export class Gems {
  constructor(scene, T) {
    this.T = T; this.l = []; this.seen = new Map(); const g = new THREE.OctahedronGeometry(.42, 0); g.scale(.62, 1.25, .62); this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .0, roughness: .12, metalness: .1, flatShading: true }), MAX);
    this.m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * 1.5;'); };
    const p = new THREE.CylinderGeometry(.55, 1, 1, 12, 6, true); p.translate(0, .5, 0); const n = p.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill((1 - p.attributes.position.getY(i)) ** 2, i * 3, i * 3 + 3); p.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.b = new THREE.InstancedMesh(p, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), MAX + 1);
    for (const m of [this.m, this.b]) { m.count = 0; m.frustumCulled = false; for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, C.set('#fff')); scene.add(m); }
  }
  /** l = [[id, element, x, z]] */
  set(l) { const now = performance.now(), old = this.seen; this.seen = new Map(); this.l = l.slice(0, MAX); for (const q of this.l) this.seen.set(q[0], old.get(q[0]) || now); }
  take(id) { this.l = this.l.filter((q) => q[0] !== id); }
  clear() { this.l = []; this.isle = null; }
  update(t, cam, isle) {
    let i = 0, k = 0; const now = performance.now(); for (const [id, el, x, z] of this.l) { const d = Math.hypot(x - cam.x, z - cam.z); if (d > 170) continue; const y = Math.max(this.T.height(x, z), 0), s = Math.min(1, (now - this.seen.get(id)) / 350) * (1 + Math.min(1.6, d / 45)); O.position.set(x, y + .85 + Math.sin(t * 2 + id) * .14, z); O.rotation.set(0, t * 1.4 + id, .16); O.scale.setScalar(s); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); this.m.setColorAt(i++, C.set(css(el))); O.position.y = y; O.rotation.set(0, 0, 0); O.scale.set(.32 * s, 6, .32 * s); O.updateMatrix(); this.b.setMatrixAt(k, O.matrix); this.b.setColorAt(k++, C.set(css(el)).multiplyScalar(.5)); }
    if (isle && isle[0] !== 'storm') { const [, x, z, el] = isle, d = Math.hypot(x - cam.x, z - cam.z), y = Math.max(this.T.height(x, z), 0); O.position.set(x, y - 1, z); O.rotation.set(0, 0, 0); O.scale.set(2.2 + d * .008, 95, 2.2 + d * .008); O.updateMatrix(); this.b.setMatrixAt(k, O.matrix); this.b.setColorAt(k++, C.set(el >= 0 ? css(el) : css(Math.floor(t * .8) % ELEMENTS.length)).multiplyScalar(Math.min(.55, .12 + d / 220))); }
    this.m.count = i; this.b.count = k; for (const m of [this.m, this.b]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}
