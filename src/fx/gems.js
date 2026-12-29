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
